package com.pedrohenc.erp.controller;

import com.pedrohenc.erp.dto.payable.PayableFromOrderRequest;
import com.pedrohenc.erp.dto.payable.PayablePageRequest;
import com.pedrohenc.erp.dto.payable.PayablePageResponse;
import com.pedrohenc.erp.dto.payable.PayablePaymentRequest;
import com.pedrohenc.erp.dto.payable.PayableRequest;
import com.pedrohenc.erp.dto.payable.PayableResponse;
import com.pedrohenc.erp.security.Roles;
import com.pedrohenc.erp.service.PayableService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/payables")
public class PayableController {

    private final PayableService service;

    @PreAuthorize(Roles.FINANCE)
    @GetMapping("/page")
    public PayablePageResponse findPage(@Valid @ModelAttribute PayablePageRequest request) {
        return service.findPage(request);
    }

    @PreAuthorize(Roles.FINANCE)
    @GetMapping("/{id}")
    public PayableResponse findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @PreAuthorize(Roles.FINANCE)
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PayableResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PayableRequest request) {
        return service.create(actingUser(jwt), request);
    }

    @PreAuthorize(Roles.FINANCE)
    @PostMapping("/from-purchase-order/{orderId}")
    @ResponseStatus(HttpStatus.CREATED)
    public PayableResponse createFromOrder(@AuthenticationPrincipal Jwt jwt, @PathVariable Long orderId,
                                           @Valid @RequestBody PayableFromOrderRequest request) {
        return service.createFromOrder(actingUser(jwt), orderId, request);
    }

    @PreAuthorize(Roles.FINANCE)
    @PutMapping("/{id}")
    public PayableResponse update(@PathVariable Long id, @Valid @RequestBody PayableRequest request) {
        return service.update(id, request);
    }

    @PreAuthorize(Roles.FINANCE)
    @PostMapping("/{id}/pay")
    public PayableResponse pay(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
                               @Valid @RequestBody PayablePaymentRequest request) {
        return service.pay(actingUser(jwt), id, request);
    }

    @PreAuthorize(Roles.FINANCE)
    @PostMapping("/{id}/cancel")
    public PayableResponse cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return service.cancel(actingUser(jwt), id);
    }

    private static long actingUser(Jwt jwt) {
        return Long.parseLong(jwt.getSubject());
    }
}
