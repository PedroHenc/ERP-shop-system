package com.pedrohenc.erp.dto.customer;

import java.time.LocalDateTime;

public record CustomerResponse(
        Long id,
        Long version,
        String name,
        String phone,
        String email,
        Boolean active,
        LocalDateTime createdDate,
        LocalDateTime lastModifiedDate
) {
}
