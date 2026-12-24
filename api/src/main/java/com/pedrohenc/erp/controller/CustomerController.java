package com.pedrohenc.erp.controller;

import com.pedrohenc.erp.dto.StatusRequest;
import com.pedrohenc.erp.dto.customer.CustomerPageRequest;
import com.pedrohenc.erp.dto.customer.CustomerPageResponse;
import com.pedrohenc.erp.dto.customer.CustomerRequest;
import com.pedrohenc.erp.dto.customer.CustomerResponse;
import com.pedrohenc.erp.service.CustomerService;
import com.pedrohenc.erp.security.Roles;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;

@RestController
@RequestMapping("/customers")
@RequiredArgsConstructor
public class CustomerController {

    private final CustomerService customerService;

    @PreAuthorize(Roles.CUSTOMER_READ)
    @GetMapping("/page")
    public CustomerPageResponse findPage(@Valid @ModelAttribute CustomerPageRequest request) {
        return customerService.findPage(request);
    }

    @PreAuthorize(Roles.CUSTOMER_READ)
    @GetMapping("/{id}")
    public CustomerResponse findById(@PathVariable Long id) {
        return customerService.findById(id);
    }

    @PreAuthorize(Roles.CUSTOMER_CREATE)
    @PostMapping
    public ResponseEntity<CustomerResponse> create(@Valid @RequestBody CustomerRequest request) {
        CustomerResponse customer = customerService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(customer.id())
                .toUri();

        return ResponseEntity.created(location).body(customer);
    }

    @PreAuthorize(Roles.CUSTOMER_WRITE)
    @PutMapping("/{id}")
    public CustomerResponse update(@PathVariable Long id, @Valid @RequestBody CustomerRequest request) {
        return customerService.update(id, request);
    }

    @PreAuthorize(Roles.CUSTOMER_WRITE)
    @PatchMapping("/{id}/status")
    public CustomerResponse setStatus(@PathVariable Long id, @Valid @RequestBody StatusRequest request) {
        return customerService.setStatus(id, request.active());
    }
}
