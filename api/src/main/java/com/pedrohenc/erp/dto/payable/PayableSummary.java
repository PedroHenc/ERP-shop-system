package com.pedrohenc.erp.dto.payable;

import com.pedrohenc.erp.entity.PayableStatus;
import com.pedrohenc.erp.entity.TbPayable;
import com.pedrohenc.erp.entity.TbPurchaseOrder;
import com.pedrohenc.erp.entity.TbSupplier;

import java.math.BigDecimal;
import java.time.LocalDate;

/** A row of the bills list. */
public record PayableSummary(Long id, String description, Long supplierId, String supplierName, Long purchaseOrderId,
                             Long purchaseOrderNumber, BigDecimal amount, LocalDate dueDate, PayableStatus status,
                             LocalDate paidOn) {

    public static PayableSummary from(TbPayable payable) {
        TbSupplier supplier = payable.getSupplier();
        TbPurchaseOrder order = payable.getPurchaseOrder();
        return new PayableSummary(payable.getId(), payable.getDescription(), supplier == null ? null : supplier.getId(),
                supplier == null ? null : supplier.displayName(), order == null ? null : order.getId(),
                order == null ? null : order.getNumber(), payable.getAmount(), payable.getDueDate(), payable.getStatus(),
                payable.getPaidOn());
    }
}
