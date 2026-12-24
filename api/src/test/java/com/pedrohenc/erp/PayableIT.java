package com.pedrohenc.erp;

import com.jayway.jsonpath.JsonPath;
import com.pedrohenc.erp.entity.PurchaseOrderStatus;
import com.pedrohenc.erp.entity.TbPurchaseOrder;
import com.pedrohenc.erp.entity.TbStore;
import com.pedrohenc.erp.entity.TbSupplier;
import com.pedrohenc.erp.entity.TbUser;
import com.pedrohenc.erp.entity.UserRole;
import com.pedrohenc.erp.repository.PurchaseOrderRepository;
import com.pedrohenc.erp.repository.StoreRepository;
import com.pedrohenc.erp.repository.SupplierRepository;
import com.pedrohenc.erp.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Accounts payable end to end: create, edit, pay and cancel, the filters (overdue included), the bill of a
 * received purchase order (once per order), who may do what, and the isolation between stores.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Testcontainers(disabledWithoutDocker = true)
class PayableIT {

    private static final String PREFIX = "Payable IT";
    private static final String PASSWORD = "payable-pass-1";

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private StoreRepository storeRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private SupplierRepository supplierRepository;
    @Autowired
    private PurchaseOrderRepository orderRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;
    @Autowired
    private JdbcTemplate jdbcTemplate;

    private final LocalDate today = LocalDate.now(ZoneOffset.UTC);
    private long store;
    private long otherStore;
    private TbSupplier supplier;
    private String manager;

    @BeforeEach
    void seed() throws Exception {
        cleanUp();
        store = storeRepository.save(TbStore.builder().name(PREFIX + " A").build()).getId();
        otherStore = storeRepository.save(TbStore.builder().name(PREFIX + " B").build()).getId();
        user(store, "admin@payable.test", UserRole.ADMIN);
        user(store, "manager@payable.test", UserRole.MANAGER);
        user(store, "stock@payable.test", UserRole.STOCK);
        user(store, "cashier@payable.test", UserRole.CASHIER);
        user(otherStore, "other@payable.test", UserRole.ADMIN);
        supplier = supplier(store, "PAYTAX1");
        manager = bearerOf("manager@payable.test");
    }

    @AfterEach
    void cleanUp() {
        SecurityContextHolder.clearContext();
        String stores = "(select id from shop_api.tb_stores where name like '" + PREFIX + "%')";
        jdbcTemplate.update("delete from shop_api.tb_refresh_tokens where user_id in "
                + "(select id from shop_api.tb_users where store_id in " + stores + ")");
        jdbcTemplate.update("delete from shop_api.tb_payables where store_id in " + stores);
        jdbcTemplate.update("delete from shop_api.tb_purchase_orders where store_id in " + stores);
        jdbcTemplate.update("delete from shop_api.tb_suppliers where store_id in " + stores);
        jdbcTemplate.update("delete from shop_api.tb_users where store_id in " + stores);
        jdbcTemplate.update("delete from shop_api.tb_stores where name like '" + PREFIX + "%'");
    }

    private void user(long storeId, String email, UserRole role) {
        userRepository.save(TbUser.builder().storeId(storeId).name(role.name()).email(email)
                .passwordHash(passwordEncoder.encode(PASSWORD)).role(role).active(true).build());
    }

    private TbSupplier supplier(long storeId, String taxId) {
        return supplierRepository.save(TbSupplier.builder().storeId(storeId).legalName("Distribuidora Ltda")
                .tradeName("Distri").taxId(taxId).active(true).build());
    }

    private long order(PurchaseOrderStatus status, String receivedTotal) {
        return orderRepository.save(TbPurchaseOrder.builder().storeId(store).number(orderNumber()).status(status)
                .supplier(supplier).total(new BigDecimal("95.00"))
                .receivedTotal(receivedTotal == null ? null : new BigDecimal(receivedTotal))
                .createdAt(Instant.now()).build()).getId();
    }

    private long orderNumber() {
        return jdbcTemplate.queryForObject("select count(*) + 1 from shop_api.tb_purchase_orders where store_id = ?", Long.class, store);
    }

    private String bearerOf(String email) throws Exception {
        MvcResult result = call("POST", "/auth/login", null, "{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}");
        return "Bearer " + JsonPath.<String>read(result.getResponse().getContentAsString(), "$.accessToken");
    }

    private MvcResult call(String method, String url, String bearer, String body) throws Exception {
        var builder = switch (method) {
            case "GET" -> get(url);
            case "PUT" -> put(url);
            default -> post(url);
        };
        if (bearer != null) {
            builder.header("Authorization", bearer);
        }
        if (body != null) {
            builder.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mockMvc.perform(builder).andReturn();
    }

    private int statusOf(String method, String url, String bearer, String body) throws Exception {
        return call(method, url, bearer, body).getResponse().getStatus();
    }

    /** Asserts a 400 on the given field. */
    private void refused(String field, String method, String url, String body) throws Exception {
        MvcResult result = call(method, url, manager, body);
        assertThat(result.getResponse().getStatus()).isEqualTo(400);
        assertThat(JsonPath.<java.util.Map<String, String>>read(result.getResponse().getContentAsString(), "$.errors"))
                .containsKey(field);
    }

    private static <T> T read(MvcResult result, String path) throws Exception {
        return JsonPath.read(result.getResponse().getContentAsString(), path);
    }

    private String bill(String description, Long supplierId, String amount, LocalDate due) {
        return "{\"description\":\"%s\",\"supplierId\":%s,\"amount\":%s,\"dueDate\":\"%s\"}"
                .formatted(description, supplierId, amount, due);
    }

    private long create(String body) throws Exception {
        MvcResult result = call("POST", "/payables", manager, body);
        assertThat(result.getResponse().getStatus()).isEqualTo(201);
        return PayableIT.<Number>read(result, "$.id").longValue();
    }

    private String payment(LocalDate paidOn) {
        return "{\"paidOn\":\"%s\",\"paymentMethod\":\"PIX\"}".formatted(paidOn);
    }

    private List<String> descriptions(String query) throws Exception {
        MvcResult result = call("GET", "/payables/page" + query, manager, null);
        assertThat(result.getResponse().getStatus()).isEqualTo(200);
        return read(result, "$.content[*].description");
    }

    @Test
    void aBillIsCreatedEditedAndPaidOnce() throws Exception {
        long id = create(bill("  Rent  ", null, "1500.50", today.plusDays(5)));
        MvcResult created = call("GET", "/payables/" + id, manager, null);
        assertThat(PayableIT.<String>read(created, "$.description")).isEqualTo("Rent");
        assertThat(PayableIT.<Object>read(created, "$.supplierName")).isNull();
        assertThat(PayableIT.<Double>read(created, "$.amount")).isEqualTo(1500.5);
        assertThat(PayableIT.<String>read(created, "$.status")).isEqualTo("OPEN");
        assertThat(PayableIT.<String>read(created, "$.createdByName")).isEqualTo("MANAGER");

        MvcResult edited = call("PUT", "/payables/" + id, manager, bill("Shelves", supplier.getId(), "900", today.plusDays(9)));
        assertThat(edited.getResponse().getStatus()).isEqualTo(200);
        assertThat(PayableIT.<String>read(edited, "$.supplierName")).isEqualTo("Distri");
        assertThat(PayableIT.<String>read(edited, "$.dueDate")).isEqualTo(today.plusDays(9).toString());

        MvcResult paid = call("POST", "/payables/" + id + "/pay", manager, payment(today.minusDays(1)));
        assertThat(paid.getResponse().getStatus()).isEqualTo(200);
        assertThat(PayableIT.<String>read(paid, "$.status")).isEqualTo("PAID");
        assertThat(PayableIT.<String>read(paid, "$.paidOn")).isEqualTo(today.minusDays(1).toString());
        assertThat(PayableIT.<String>read(paid, "$.paymentMethod")).isEqualTo("PIX");
        assertThat(PayableIT.<String>read(paid, "$.paidByName")).isEqualTo("MANAGER");

        // Paid: closed for good.
        refused("status", "POST", "/payables/" + id + "/pay", payment(today));
        refused("status", "POST", "/payables/" + id + "/cancel", null);
        refused("status", "PUT", "/payables/" + id, bill("Rent", null, "1", today));
    }

    @Test
    void aCancelledBillCannotBePaid() throws Exception {
        long id = create(bill("Rent", null, "10", today));
        MvcResult cancelled = call("POST", "/payables/" + id + "/cancel", manager, null);
        assertThat(PayableIT.<String>read(cancelled, "$.status")).isEqualTo("CANCELLED");
        refused("status", "POST", "/payables/" + id + "/pay", payment(today));
    }

    @Test
    void invalidBillsAndPaymentsAreRefused() throws Exception {
        refused("description", "POST", "/payables", bill(" ", null, "10", today));
        refused("amount", "POST", "/payables", bill("Rent", null, "0", today));
        refused("amount", "POST", "/payables", bill("Rent", null, "10.005", today));
        refused("dueDate", "POST", "/payables", "{\"description\":\"Rent\",\"amount\":10}");
        refused("supplierId", "POST", "/payables", bill("Rent", supplier(otherStore, "PAYTAX2").getId(), "10", today));
        supplier.setActive(false);
        supplierRepository.save(supplier);
        refused("supplierId", "POST", "/payables", bill("Rent", supplier.getId(), "10", today));

        long id = create(bill("Rent", null, "10", today));
        refused("paidOn", "POST", "/payables/" + id + "/pay", payment(today.plusDays(3)));
        refused("paymentMethod", "POST", "/payables/" + id + "/pay", "{\"paidOn\":\"" + today + "\"}");
    }

    @Test
    void theListFiltersPagesAndFindsWhatIsOverdue() throws Exception {
        create(bill("Late rent", null, "10", today.minusDays(3)));
        create(bill("Later rent", null, "10", today.minusDays(9)));
        long paidLate = create(bill("Paid late", null, "10", today.minusDays(5)));
        call("POST", "/payables/" + paidLate + "/pay", manager, payment(today));
        create(bill("Due today", null, "10", today));
        create(bill("Coffee 100%", supplier.getId(), "10", today.plusDays(20)));

        // Open bills: the most urgent first. Due today is not overdue yet.
        assertThat(descriptions("?status=OPEN")).containsExactly("Later rent", "Late rent", "Due today", "Coffee 100%");
        assertThat(descriptions("?overdue=true")).containsExactly("Later rent", "Late rent");
        assertThat(descriptions("?status=PAID")).containsExactly("Paid late");
        // Everything: the latest due dates first.
        assertThat(descriptions("")).startsWith("Coffee 100%", "Due today").hasSize(5);
        assertThat(descriptions("?supplierId=" + supplier.getId())).containsExactly("Coffee 100%");
        assertThat(descriptions("?search=RENT&status=OPEN")).containsExactly("Later rent", "Late rent");
        // The search also finds the supplier, and % is only a character.
        assertThat(descriptions("?search=distri")).containsExactly("Coffee 100%");
        assertThat(mockMvc.perform(get("/payables/page").param("search", "%").header("Authorization", manager))
                .andReturn().getResponse().getContentAsString()).contains("\"totalElements\":1");
        assertThat(descriptions("?dueFrom=" + today + "&dueTo=" + today)).containsExactly("Due today");

        MvcResult page = call("GET", "/payables/page?size=2&page=1", manager, null);
        assertThat(PayableIT.<Integer>read(page, "$.totalElements")).isEqualTo(5);
        assertThat(PayableIT.<Integer>read(page, "$.totalPages")).isEqualTo(3);
        assertThat(PayableIT.<List<Object>>read(page, "$.content")).hasSize(2);

        refused("zone", "GET", "/payables/page?overdue=true&zone=Nowhere/City", null);
    }

    @Test
    void aReceivedOrderBecomesOneBillWithTheReceivedTotal() throws Exception {
        long order = order(PurchaseOrderStatus.RECEIVED, "87.00");
        String url = "/payables/from-purchase-order/" + order;
        String body = "{\"dueDate\":\"%s\"}".formatted(today.plusDays(30));
        MvcResult created = call("POST", url, manager, body);
        assertThat(created.getResponse().getStatus()).isEqualTo(201);
        assertThat(PayableIT.<Double>read(created, "$.amount")).isEqualTo(87.0);
        assertThat(PayableIT.<String>read(created, "$.supplierName")).isEqualTo("Distri");
        assertThat(PayableIT.<String>read(created, "$.description")).isEqualTo("Purchase order #1");
        assertThat(PayableIT.<Integer>read(created, "$.purchaseOrderNumber")).isEqualTo(1);
        long id = PayableIT.<Number>read(created, "$.id").longValue();

        refused("purchaseOrderId", "POST", url, body);
        assertThat(descriptions("?purchaseOrderId=" + order)).hasSize(1);

        // Its amount and supplier are the order's; the rest can change.
        refused("amount", "PUT", "/payables/" + id, bill("Coffee", supplier.getId(), "80", today));
        refused("supplierId", "PUT", "/payables/" + id, bill("Coffee", null, "87", today));
        assertThat(statusOf("PUT", "/payables/" + id, manager, bill("Coffee", supplier.getId(), "87", today))).isEqualTo(200);

        // Cancelled by mistake: the order can be billed again.
        assertThat(statusOf("POST", "/payables/" + id + "/cancel", manager, null)).isEqualTo(200);
        assertThat(statusOf("POST", url, manager, body)).isEqualTo(201);
    }

    @Test
    void onlyAReceivedOrderWithSomethingToPayBecomesABill() throws Exception {
        String body = "{\"dueDate\":\"%s\"}".formatted(today);
        refused("purchaseOrderId", "POST", "/payables/from-purchase-order/" + order(PurchaseOrderStatus.ORDERED, null), body);
        refused("purchaseOrderId", "POST", "/payables/from-purchase-order/" + order(PurchaseOrderStatus.RECEIVED, "0.00"), body);
        assertThat(statusOf("POST", "/payables/from-purchase-order/999999999", manager, body)).isEqualTo(404);
    }

    @Test
    void simultaneousRequestsStillCreateOneBillPerOrder() throws Exception {
        String url = "/payables/from-purchase-order/" + order(PurchaseOrderStatus.RECEIVED, "87.00");
        String body = "{\"dueDate\":\"%s\"}".formatted(today);
        Callable<Integer> request = () -> statusOf("POST", url, manager, body);
        try (var pool = Executors.newFixedThreadPool(4)) {
            List<Integer> statuses = new java.util.ArrayList<>();
            for (var future : pool.invokeAll(List.of(request, request, request, request))) {
                statuses.add(future.get());
            }
            assertThat(statuses).containsExactlyInAnyOrder(201, 400, 400, 400);
        }
    }

    @Test
    void onlyAdminsAndManagersOfTheStoreSeeAndChangeItsBills() throws Exception {
        long id = create(bill("Rent", null, "10", today));
        long order = order(PurchaseOrderStatus.RECEIVED, "87.00");
        String due = "{\"dueDate\":\"%s\"}".formatted(today);
        for (String email : List.of("stock@payable.test", "cashier@payable.test")) {
            String bearer = bearerOf(email);
            assertThat(statusOf("GET", "/payables/page", bearer, null)).isEqualTo(403);
            assertThat(statusOf("GET", "/payables/" + id, bearer, null)).isEqualTo(403);
            assertThat(statusOf("POST", "/payables", bearer, bill("Rent", null, "10", today))).isEqualTo(403);
            assertThat(statusOf("PUT", "/payables/" + id, bearer, bill("Rent", null, "10", today))).isEqualTo(403);
            assertThat(statusOf("POST", "/payables/" + id + "/pay", bearer, payment(today))).isEqualTo(403);
            assertThat(statusOf("POST", "/payables/" + id + "/cancel", bearer, null)).isEqualTo(403);
            assertThat(statusOf("POST", "/payables/from-purchase-order/" + order, bearer, due)).isEqualTo(403);
        }
        assertThat(statusOf("GET", "/payables/" + id, bearerOf("admin@payable.test"), null)).isEqualTo(200);

        String other = bearerOf("other@payable.test");
        assertThat(PayableIT.<Integer>read(call("GET", "/payables/page", other, null), "$.totalElements")).isZero();
        assertThat(statusOf("GET", "/payables/" + id, other, null)).isEqualTo(404);
        assertThat(statusOf("PUT", "/payables/" + id, other, bill("Mine", null, "10", today))).isEqualTo(404);
        assertThat(statusOf("POST", "/payables/" + id + "/pay", other, payment(today))).isEqualTo(404);
        assertThat(statusOf("POST", "/payables/" + id + "/cancel", other, null)).isEqualTo(404);
        assertThat(statusOf("POST", "/payables/from-purchase-order/" + order, other, due)).isEqualTo(404);
    }
}
