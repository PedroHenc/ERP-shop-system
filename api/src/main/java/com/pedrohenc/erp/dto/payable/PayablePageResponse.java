package com.pedrohenc.erp.dto.payable;

import java.util.List;

public record PayablePageResponse(List<PayableSummary> content, int page, int size, long totalElements, int totalPages,
                                  boolean last) {
}
