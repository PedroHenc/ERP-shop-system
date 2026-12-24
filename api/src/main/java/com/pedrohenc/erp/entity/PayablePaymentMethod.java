package com.pedrohenc.erp.entity;

/** How a bill is paid; wider than {@link PaymentMethod}, which is what the point of sale accepts. */
public enum PayablePaymentMethod {
    CASH,
    PIX,
    DEBIT_CARD,
    CREDIT_CARD,
    BOLETO,
    BANK_TRANSFER
}
