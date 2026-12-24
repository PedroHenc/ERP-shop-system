package com.pedrohenc.erp.service;

import com.pedrohenc.erp.dto.payable.PayableFromOrderRequest;
import com.pedrohenc.erp.dto.payable.PayablePageRequest;
import com.pedrohenc.erp.dto.payable.PayablePageResponse;
import com.pedrohenc.erp.dto.payable.PayablePaymentRequest;
import com.pedrohenc.erp.dto.payable.PayableRequest;
import com.pedrohenc.erp.dto.payable.PayableResponse;
import com.pedrohenc.erp.dto.payable.PayableSummary;
import com.pedrohenc.erp.entity.PayableStatus;
import com.pedrohenc.erp.entity.PurchaseOrderStatus;
import com.pedrohenc.erp.entity.TbPayable;
import com.pedrohenc.erp.entity.TbPurchaseOrder;
import com.pedrohenc.erp.entity.TbSupplier;
import com.pedrohenc.erp.entity.TbUser;
import com.pedrohenc.erp.exception.FieldErrorException;
import com.pedrohenc.erp.exception.ResourceNotFoundException;
import com.pedrohenc.erp.repository.PayableRepository;
import com.pedrohenc.erp.repository.PurchaseOrderRepository;
import com.pedrohenc.erp.repository.SupplierRepository;
import com.pedrohenc.erp.repository.UserRepository;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Accounts payable: bills typed in or made from a received purchase order (one per order, with the received
 * total), edited while open, then paid or cancelled for good.
 */
@Service
@RequiredArgsConstructor
public class PayableService {

    private static final Sort EARLIEST_DUE_FIRST = Sort.by(Sort.Direction.ASC, "dueDate", "id");
    private static final Sort LATEST_DUE_FIRST = Sort.by(Sort.Direction.DESC, "dueDate", "id");
    /** The first zone to reach a new day: a payment dated later than its today is in the future everywhere. */
    private static final ZoneOffset EARLIEST_ZONE = ZoneOffset.ofHours(14);

    private final PayableRepository payableRepository;
    private final PurchaseOrderRepository orderRepository;
    private final SupplierRepository supplierRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    @Transactional
    public PayableResponse create(long actingUserId, PayableRequest request) {
        TbUser author = user(actingUserId);
        TbPayable payable = open(author);
        fill(payable, request);
        return PayableResponse.from(payableRepository.save(payable));
    }

    /** The bill of a received order. The order is locked, so simultaneous requests still make a single bill. */
    @Transactional
    public PayableResponse createFromOrder(long actingUserId, Long orderId, PayableFromOrderRequest request) {
        TbUser author = user(actingUserId);
        TbPurchaseOrder order = orderRepository.findForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Purchase order", orderId));
        if (order.getStatus() != PurchaseOrderStatus.RECEIVED) {
            throw new FieldErrorException("purchaseOrderId", "Only a received order can become a bill");
        }
        if (order.getReceivedTotal().signum() <= 0) {
            throw new FieldErrorException("purchaseOrderId", "Nothing was received to pay for");
        }
        if (payableRepository.existsByPurchaseOrderIdAndStatusNot(orderId, PayableStatus.CANCELLED)) {
            throw new FieldErrorException("purchaseOrderId", "This order already has a bill");
        }
        TbPayable payable = open(author);
        payable.setPurchaseOrder(order);
        payable.setSupplier(order.getSupplier());
        payable.setAmount(order.getReceivedTotal());
        payable.setDescription(StringUtils.hasText(request.description())
                ? request.description().trim() : "Purchase order #" + order.getNumber());
        payable.setDueDate(request.dueDate());
        payable.setNotes(notes(request.notes()));
        return PayableResponse.from(payableRepository.save(payable));
    }

    /** Only an open bill is edited; one made from an order keeps the order's supplier and amount. */
    @Transactional
    public PayableResponse update(Long id, PayableRequest request) {
        TbPayable payable = lockedOpen(id, "Only an open bill can be edited");
        if (payable.getPurchaseOrder() != null) {
            if (request.amount().compareTo(payable.getAmount()) != 0) {
                throw new FieldErrorException("amount", "The amount comes from the purchase order");
            }
            if (!Objects.equals(request.supplierId(), payable.getSupplier().getId())) {
                throw new FieldErrorException("supplierId", "The supplier comes from the purchase order");
            }
        }
        fill(payable, request);
        return PayableResponse.from(payable);
    }

    @Transactional
    public PayableResponse pay(long actingUserId, Long id, PayablePaymentRequest request) {
        TbUser author = user(actingUserId);
        TbPayable payable = lockedOpen(id, "Only an open bill can be paid");
        if (request.paidOn().isAfter(LocalDate.now(clock.withZone(EARLIEST_ZONE)))) {
            throw new FieldErrorException("paidOn", "The payment date cannot be in the future");
        }
        payable.setStatus(PayableStatus.PAID);
        payable.setPaidOn(request.paidOn());
        payable.setPaymentMethod(request.paymentMethod());
        payable.setPaidAt(clock.instant());
        payable.setPaidBy(author);
        return PayableResponse.from(payable);
    }

    @Transactional
    public PayableResponse cancel(long actingUserId, Long id) {
        TbUser author = user(actingUserId);
        TbPayable payable = lockedOpen(id, "Only an open bill can be cancelled");
        payable.setStatus(PayableStatus.CANCELLED);
        payable.setCancelledAt(clock.instant());
        payable.setCancelledBy(author);
        return PayableResponse.from(payable);
    }

    @Transactional(readOnly = true)
    public PayableResponse findById(Long id) {
        return PayableResponse.from(payableRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Bill", id)));
    }

    @Transactional(readOnly = true)
    public PayablePageResponse findPage(PayablePageRequest request) {
        LocalDate today = LocalDate.now(clock.withZone(ReportService.zone(request.zone())));
        Sort sort = request.overdue() || request.status() == PayableStatus.OPEN ? EARLIEST_DUE_FIRST : LATEST_DUE_FIRST;
        Page<TbPayable> result = payableRepository.findAll(specification(request, today),
                PageRequest.of(request.page(), request.size(), sort));
        return new PayablePageResponse(result.getContent().stream().map(PayableSummary::from).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages(), result.isLast());
    }

    private TbPayable open(TbUser author) {
        return TbPayable.builder()
                .storeId(author.getStoreId())
                .status(PayableStatus.OPEN)
                .createdBy(author)
                .createdAt(clock.instant())
                .build();
    }

    private void fill(TbPayable payable, PayableRequest request) {
        payable.setSupplier(supplier(request.supplierId(), payable.getSupplier()));
        payable.setDescription(request.description().trim());
        payable.setAmount(request.amount());
        payable.setDueDate(request.dueDate());
        payable.setNotes(notes(request.notes()));
    }

    /** An inactive supplier is refused, unless the bill already had it. */
    private TbSupplier supplier(Long id, TbSupplier current) {
        if (id == null) {
            return null;
        }
        if (current != null && current.getId().equals(id)) {
            return current;
        }
        TbSupplier supplier = supplierRepository.findById(id)
                .orElseThrow(() -> new FieldErrorException("supplierId", "Supplier not found"));
        if (!Boolean.TRUE.equals(supplier.getActive())) {
            throw new FieldErrorException("supplierId", "This supplier is inactive");
        }
        return supplier;
    }

    private static String notes(String notes) {
        return StringUtils.hasText(notes) ? notes.trim() : null;
    }

    private TbPayable lockedOpen(Long id, String refusal) {
        TbPayable payable = payableRepository.findForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("Bill", id));
        if (payable.getStatus() != PayableStatus.OPEN) {
            throw new FieldErrorException("status", refusal);
        }
        return payable;
    }

    private TbUser user(long id) {
        return userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User", id));
    }

    private static Specification<TbPayable> specification(PayablePageRequest request, LocalDate today) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (request.status() != null) {
                predicates.add(cb.equal(root.get("status"), request.status()));
            }
            if (request.overdue()) {
                predicates.add(cb.equal(root.get("status"), PayableStatus.OPEN));
                predicates.add(cb.lessThan(root.get("dueDate"), today));
            }
            if (request.supplierId() != null) {
                predicates.add(cb.equal(root.get("supplier").get("id"), request.supplierId()));
            }
            if (request.purchaseOrderId() != null) {
                predicates.add(cb.equal(root.get("purchaseOrder").get("id"), request.purchaseOrderId()));
            }
            if (request.dueFrom() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("dueDate"), request.dueFrom()));
            }
            if (request.dueTo() != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("dueDate"), request.dueTo()));
            }
            if (StringUtils.hasText(request.search())) {
                String pattern = LikePatterns.containsIgnoreCase(request.search().trim());
                var supplier = root.join("supplier", JoinType.LEFT);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("description")), pattern, LikePatterns.ESCAPE),
                        cb.like(cb.lower(supplier.get("legalName")), pattern, LikePatterns.ESCAPE),
                        cb.like(cb.lower(supplier.get("tradeName")), pattern, LikePatterns.ESCAPE)));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
