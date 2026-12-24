package com.pedrohenc.erp.dto.payable;

import com.pedrohenc.erp.entity.PayablePaymentMethod;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

/** The day a bill was paid (today or before) and how. */
public record PayablePaymentRequest(
        @NotNull LocalDate paidOn,
        @NotNull PayablePaymentMethod paymentMethod
) {
}
