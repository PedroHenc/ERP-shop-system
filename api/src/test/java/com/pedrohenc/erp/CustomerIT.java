package com.pedrohenc.erp;

import com.jayway.jsonpath.JsonPath;
import com.pedrohenc.erp.entity.TbProduct;
import com.pedrohenc.erp.entity.TbStore;
import com.pedrohenc.erp.entity.TbUser;
import com.pedrohenc.erp.entity.UserRole;
import com.pedrohenc.erp.repository.ProductRepository;
import com.pedrohenc.erp.repository.StoreRepository;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Customers behind the real HTTP stack and PostgreSQL: the search, the store isolation, and the
 * optional customer of a sale with the purchase history it feeds. Skipped when Docker is not available.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Testcontainers(disabledWithoutDocker = true)
class CustomerIT {

    private static final String PREFIX = "Customer IT";
    private static final String PASSWORD = "customer-pass-1";

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private StoreRepository storeRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private ProductRepository productRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;
    @Autowired
    private JdbcTemplate jdbcTemplate;

    private long coffee;
    private String cashier;
    private String manager;
    private String otherStore;

    @BeforeEach
    void seed() throws Exception {
        cleanUp();
        long storeA = storeRepository.save(TbStore.builder().name(PREFIX + " A").build()).getId();
        long storeB = storeRepository.save(TbStore.builder().name(PREFIX + " B").build()).getId();
        user(storeA, "cashier@customer.test", UserRole.CASHIER);
        user(storeA, "manager@customer.test", UserRole.MANAGER);
        user(storeB, "other@customer.test", UserRole.ADMIN);
        coffee = productRepository.save(TbProduct.builder().storeId(storeA).sku("CUST-1").name("Coffee").category("Food")
                .price(new BigDecimal("20.00")).stockQuantity(new BigDecimal("50")).active(true).build()).getId();
        cashier = bearerOf("cashier@customer.test");
        manager = bearerOf("manager@customer.test");
        otherStore = bearerOf("other@customer.test");
    }

    @AfterEach
    void cleanUp() {
        SecurityContextHolder.clearContext();
        String stores = "(select id from shop_api.tb_stores where name like '" + PREFIX + "%')";
        jdbcTemplate.update("delete from shop_api.tb_refresh_tokens where user_id in "
                + "(select id from shop_api.tb_users where store_id in " + stores + ")");
        for (String table : List.of("tb_stock_movements", "tb_sales", "tb_customers", "tb_products", "tb_users")) {
            jdbcTemplate.update("delete from shop_api." + table + " where store_id in " + stores);
        }
        jdbcTemplate.update("delete from shop_api.tb_stores where name like '" + PREFIX + "%'");
    }

    private void user(long storeId, String email, UserRole role) {
        userRepository.save(TbUser.builder().storeId(storeId).name(role + " of " + storeId).email(email)
                .passwordHash(passwordEncoder.encode(PASSWORD)).role(role).active(true).build());
    }

    private String bearerOf(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk()).andReturn();
        return "Bearer " + JsonPath.<String>read(body(result), "$.accessToken");
    }

    private static String body(MvcResult result) throws Exception {
        return result.getResponse().getContentAsString();
    }

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String bearer, String body) {
        return request.header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private static long id(MvcResult result) throws Exception {
        return ((Number) JsonPath.read(body(result), "$.id")).longValue();
    }

    private long customer(String bearer, String name, String phone, String email) throws Exception {
        return id(mockMvc.perform(json(post("/customers"), bearer,
                        "{\"name\":\"%s\",\"phone\":\"%s\",\"email\":\"%s\",\"active\":true}".formatted(name, phone, email)))
                .andExpect(status().isCreated()).andReturn());
    }

    private MvcResult sell(String customerField) throws Exception {
        return mockMvc.perform(json(post("/sales"), cashier,
                "{\"items\":[{\"productId\":%d,\"quantity\":1}],\"paymentMethod\":\"PIX\"%s}".formatted(coffee, customerField))).andReturn();
    }

    private List<String> names(String bearer, String... params) throws Exception {
        MockHttpServletRequestBuilder request = get("/customers/page").header("Authorization", bearer);
        for (int i = 0; i < params.length; i += 2) {
            request.param(params[i], params[i + 1]);
        }
        return JsonPath.read(body(mockMvc.perform(request).andExpect(status().isOk()).andReturn()), "$.content[*].name");
    }

    @Test
    void theListIsSearchedByNameEmailOrPhoneDigitsFilteredAndPaged() throws Exception {
        customer(cashier, "Maria Souza", "(11) 99999-0000", "maria@mail.test");
        long bruno = customer(cashier, "Bruno 100%", "21 3333-4444", "");
        customer(cashier, "Carla", "", "carla@shop.test");
        mockMvc.perform(json(patch("/customers/" + bruno + "/status"), manager, "{\"active\":false}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));

        assertThat(names(cashier)).containsExactly("Bruno 100%", "Carla", "Maria Souza");
        assertThat(names(cashier, "search", "souz")).containsExactly("Maria Souza");
        assertThat(names(cashier, "search", "SHOP.test")).containsExactly("Carla");
        // However the phone was typed, on the record or in the search.
        assertThat(names(cashier, "search", "11999990000")).containsExactly("Maria Souza");
        assertThat(names(cashier, "search", "(21) 3333")).containsExactly("Bruno 100%");
        assertThat(names(cashier, "search", "%")).containsExactly("Bruno 100%");
        assertThat(names(cashier, "active", "true")).containsExactly("Carla", "Maria Souza");
        assertThat(names(cashier, "size", "2", "page", "1")).containsExactly("Maria Souza");
        assertThat(names(cashier, "direction", "DESC", "size", "1")).containsExactly("Maria Souza");
    }

    @Test
    void aManagerEditsACustomerAndAStaleFormConflicts() throws Exception {
        long id = customer(cashier, "Maria", "", "");
        String edit = "{\"name\":\"Maria Souza\",\"phone\":\"11999990000\",\"active\":true,\"version\":0}";

        mockMvc.perform(json(put("/customers/" + id), manager, edit)).andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Maria Souza"))
                .andExpect(jsonPath("$.version").value(1));
        mockMvc.perform(json(put("/customers/" + id), manager, edit)).andExpect(status().isConflict());
    }

    @Test
    void aStoreNeverSeesOrUsesAnotherStoresCustomers() throws Exception {
        long theirs = customer(otherStore, "Elsewhere", "", "");

        assertThat(names(manager)).isEmpty();
        mockMvc.perform(get("/customers/" + theirs).header("Authorization", manager)).andExpect(status().isNotFound());
        mockMvc.perform(json(put("/customers/" + theirs), manager, "{\"name\":\"Hacked\",\"active\":false}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(json(patch("/customers/" + theirs + "/status"), manager, "{\"active\":false}"))
                .andExpect(status().isNotFound());
        MvcResult sale = sell(",\"customerId\":" + theirs);
        assertThat(sale.getResponse().getStatus()).isEqualTo(400);
        assertThat(JsonPath.<String>read(body(sale), "$.errors.customerId")).isEqualTo("The customer of this sale no longer exists");
        assertThat(names(otherStore)).containsExactly("Elsewhere");
    }

    @Test
    void salesWorkWithOrWithoutACustomerAndFeedTheirHistory() throws Exception {
        long maria = customer(cashier, "Maria", "", "");
        long bruno = customer(cashier, "Bruno", "", "");

        MvcResult anonymous = sell("");
        assertThat(anonymous.getResponse().getStatus()).isEqualTo(201);
        assertThat(JsonPath.<Object>read(body(anonymous), "$.customerId")).isNull();
        MvcResult hers = sell(",\"customerId\":" + maria);
        assertThat(JsonPath.<String>read(body(hers), "$.customerName")).isEqualTo("Maria");
        sell(",\"customerId\":" + bruno);

        mockMvc.perform(get("/sales/page").param("customerId", String.valueOf(maria)).header("Authorization", cashier))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(id(hers)))
                .andExpect(jsonPath("$.content[0].customerName").value("Maria"));
        mockMvc.perform(get("/sales/page").header("Authorization", cashier))
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[2].customerName").isEmpty());
        // A cancelled purchase stays in the history and keeps its customer.
        mockMvc.perform(json(post("/sales/" + id(hers) + "/cancel"), manager, "{\"reason\":\"Gave up\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.customerId").value(maria));
        mockMvc.perform(get("/sales/page").param("customerId", String.valueOf(maria)).header("Authorization", cashier))
                .andExpect(jsonPath("$.content[0].status").value("CANCELLED"));
    }

    @Test
    void anInactiveCustomerCannotBuyButKeepsTheHistory() throws Exception {
        long maria = customer(cashier, "Maria", "", "");
        long sale = id(sell(",\"customerId\":" + maria));
        mockMvc.perform(json(patch("/customers/" + maria + "/status"), manager, "{\"active\":false}")).andExpect(status().isOk());

        MvcResult refused = sell(",\"customerId\":" + maria);
        assertThat(refused.getResponse().getStatus()).isEqualTo(400);
        assertThat(JsonPath.<String>read(body(refused), "$.errors.customerId")).isEqualTo("Maria is inactive and cannot be set on a sale");
        mockMvc.perform(get("/sales/" + sale).header("Authorization", cashier)).andExpect(jsonPath("$.customerName").value("Maria"));
        assertThat(jdbcTemplate.queryForObject("select stock_quantity from shop_api.tb_products where id = ?", BigDecimal.class, coffee))
                .isEqualByComparingTo("49");
    }
}
