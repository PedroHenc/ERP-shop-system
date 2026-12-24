package com.pedrohenc.erp.entity;

/** OPEN (editable) → PAID or CANCELLED, both final. Overdue is not a status: it is OPEN past the due date. */
public enum PayableStatus {
    OPEN,
    PAID,
    CANCELLED
}
