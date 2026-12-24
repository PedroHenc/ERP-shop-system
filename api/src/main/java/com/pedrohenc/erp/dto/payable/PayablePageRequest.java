package com.pedrohenc.erp.dto.payable;

import com.pedrohenc.erp.entity.PayableStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;

/**
 * Open (or overdue) bills come with the earliest due date first, any other list with the latest first.
 * {@code overdue=true} keeps the open bills whose due date has passed in {@code zone} (IANA, UTC by default).
 * {@code search} looks in the description and the supplier's names; {@code dueFrom} and {@code dueTo} are inclusive.
 */
public record PayablePageRequest(
        @Min(0) Integer page,
        @Min(1) @Max(100) Integer size,
        PayableStatus status,
        Boolean overdue,
        String zone,
        Long supplierId,
        Long purchaseOrderId,
        String search,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dueFrom,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dueTo
) {
    public PayablePageRequest {
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
        overdue = Boolean.TRUE.equals(overdue);
    }
}
