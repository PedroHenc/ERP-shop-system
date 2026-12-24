package com.pedrohenc.erp.controller;

import com.pedrohenc.erp.config.SecurityConfig;
import com.pedrohenc.erp.dto.customer.CustomerPageResponse;
import com.pedrohenc.erp.dto.customer.CustomerRequest;
import com.pedrohenc.erp.dto.customer.CustomerResponse;
import com.pedrohenc.erp.exception.ResourceNotFoundException;
import com.pedrohenc.erp.security.JwtConfig;
import com.pedrohenc.erp.security.ProblemDetailAuthHandlers;
import com.pedrohenc.erp.service.CustomerService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.endsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(CustomerController.class)
@Import({SecurityConfig.class, JwtConfig.class, ProblemDetailAuthHandlers.class})
class CustomerControllerTest {

    private static final String BODY = "{\"name\":\"Maria Souza\",\"active\":true}";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CustomerService customerService;

    private static RequestPostProcessor asRole(String role) {
        return jwt().authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }

    private static CustomerResponse maria(boolean active) {
        return new CustomerResponse(1L, 0L, "Maria Souza", "(11) 99999-0000", "maria@mail.test", active,
                LocalDateTime.now(), LocalDateTime.now());
    }

    /** Whoever sells finds and registers customers; only managers change them; the stock team sees none. */
    @ParameterizedTest
    @CsvSource({"ADMIN,200,201,200", "MANAGER,200,201,200", "CASHIER,200,201,403", "STOCK,403,403,403"})
    void eachRoleReachesOnlyItsOperations(String role, int read, int create, int write) throws Exception {
        when(customerService.findPage(any())).thenReturn(new CustomerPageResponse(List.of(maria(true)), 0, 20, 1, 1, true));
        when(customerService.findById(1L)).thenReturn(maria(true));
        when(customerService.create(any())).thenReturn(maria(true));
        when(customerService.update(eq(1L), any())).thenReturn(maria(true));
        when(customerService.setStatus(eq(1L), anyBoolean())).thenReturn(maria(false));

        mockMvc.perform(get("/customers/page").with(asRole(role))).andExpect(status().is(read));
        mockMvc.perform(get("/customers/1").with(asRole(role))).andExpect(status().is(read));
        mockMvc.perform(post("/customers").with(asRole(role)).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().is(create));
        mockMvc.perform(put("/customers/1").with(asRole(role)).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().is(write));
        mockMvc.perform(patch("/customers/1/status").with(asRole(role)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"active\":false}")).andExpect(status().is(write));
    }

    @Test
    void anonymousRequestsAre401() throws Exception {
        mockMvc.perform(get("/customers/page")).andExpect(status().isUnauthorized());
    }

    @Test
    void createReturns201WithLocationAndTrimsTheTexts() throws Exception {
        when(customerService.create(any())).thenReturn(maria(true));

        mockMvc.perform(post("/customers").with(asRole("CASHIER")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\" Maria Souza \",\"phone\":\"  \",\"email\":\" maria@mail.test \",\"active\":true}"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", endsWith("/customers/1")));

        ArgumentCaptor<CustomerRequest> captor = ArgumentCaptor.forClass(CustomerRequest.class);
        verify(customerService).create(captor.capture());
        assertThat(captor.getValue()).isEqualTo(new CustomerRequest("Maria Souza", null, "maria@mail.test", true, null));
    }

    @Test
    void invalidFieldsReturn400() throws Exception {
        mockMvc.perform(post("/customers").with(asRole("ADMIN")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\" \",\"phone\":\"123456789012345678901\",\"email\":\"not-an-email\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.name").exists())
                .andExpect(jsonPath("$.errors.phone").exists())
                .andExpect(jsonPath("$.errors.email").exists())
                .andExpect(jsonPath("$.errors.active").exists());
    }

    @Test
    void staleUpdateReturns409() throws Exception {
        when(customerService.update(eq(1L), any())).thenThrow(new ObjectOptimisticLockingFailureException(Object.class, 1L));

        mockMvc.perform(put("/customers/1").with(asRole("ADMIN")).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isConflict());
    }

    @Test
    void unknownCustomerIs404() throws Exception {
        when(customerService.findById(9L)).thenThrow(new ResourceNotFoundException("Customer", 9L));

        mockMvc.perform(get("/customers/9").with(asRole("ADMIN"))).andExpect(status().isNotFound());
    }
}
