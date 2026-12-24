package com.pedrohenc.erp.dto.payable;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

/** The bill of a received purchase order: supplier and amount come from the order. */
public record PayableFromOrderRequest(
        /* "Purchase order #N" when blank. */
        @Size(max = 200) String description,
        @NotNull LocalDate dueDate,
        @Size(max = 1000) String notes
) {
}
