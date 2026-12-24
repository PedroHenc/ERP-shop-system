package com.pedrohenc.erp.dto.payable;

import com.pedrohenc.erp.entity.PayablePaymentMethod;
import com.pedrohenc.erp.entity.PayableStatus;
import com.pedrohenc.erp.entity.TbPayable;
import com.pedrohenc.erp.entity.TbPurchaseOrder;
import com.pedrohenc.erp.entity.TbSupplier;
import com.pedrohenc.erp.entity.TbUser;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record PayableResponse(
        Long id,
        String description,
        Long supplierId,
        String supplierName,
        Long purchaseOrderId,
        Long purchaseOrderNumber,
        BigDecimal amount,
        LocalDate dueDate,
        PayableStatus status,
        String notes,
        String createdByName,
        Instant createdAt,
        LocalDate paidOn,
        PayablePaymentMethod paymentMethod,
        Instant paidAt,
        String paidByName,
        Instant cancelledAt,
        String cancelledByName
) {

    public static PayableResponse from(TbPayable payable) {
        TbSupplier supplier = payable.getSupplier();
        TbPurchaseOrder order = payable.getPurchaseOrder();
        return new PayableResponse(payable.getId(), payable.getDescription(), supplier == null ? null : supplier.getId(),
                supplier == null ? null : supplier.displayName(), order == null ? null : order.getId(),
                order == null ? null : order.getNumber(), payable.getAmount(), payable.getDueDate(), payable.getStatus(),
                payable.getNotes(), name(payable.getCreatedBy()), payable.getCreatedAt(), payable.getPaidOn(),
                payable.getPaymentMethod(), payable.getPaidAt(), name(payable.getPaidBy()), payable.getCancelledAt(),
                name(payable.getCancelledBy()));
    }

    private static String name(TbUser user) {
        return user == null ? null : user.getName();
    }
}
