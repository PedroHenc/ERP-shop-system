package com.pedrohenc.erp.dto.payable;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

/** A bill typed in or edited; the supplier is optional (rent, taxes…). */
public record PayableRequest(
        @NotBlank @Size(max = 200) String description,
        Long supplierId,
        @NotNull @DecimalMin("0.01") @Digits(integer = 17, fraction = 2) BigDecimal amount,
        @NotNull LocalDate dueDate,
        @Size(max = 1000) String notes
) {
}
