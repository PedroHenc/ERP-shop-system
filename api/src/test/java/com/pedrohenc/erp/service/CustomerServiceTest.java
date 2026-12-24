package com.pedrohenc.erp.service;

import com.pedrohenc.erp.dto.customer.CustomerPageRequest;
import com.pedrohenc.erp.dto.customer.CustomerRequest;
import com.pedrohenc.erp.dto.customer.CustomerResponse;
import com.pedrohenc.erp.entity.TbCustomer;
import com.pedrohenc.erp.exception.ResourceNotFoundException;
import com.pedrohenc.erp.repository.CustomerRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.orm.ObjectOptimisticLockingFailureException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CustomerServiceTest {

    @Mock
    private CustomerRepository customerRepository;

    @InjectMocks
    private CustomerService customerService;

    private static TbCustomer maria(long version) {
        return TbCustomer.builder().id(1L).version(version).name("Maria Souza").phone("11999990000").active(true).build();
    }

    @Test
    void createKeepsOnlyWhatWasGiven() {
        when(customerRepository.save(any(TbCustomer.class))).thenAnswer(inv -> inv.getArgument(0));

        CustomerResponse created = customerService.create(new CustomerRequest(" Maria Souza ", " ", "", true, null));

        assertThat(created.name()).isEqualTo("Maria Souza");
        assertThat(created.phone()).isNull();
        assertThat(created.email()).isNull();
        assertThat(created.active()).isTrue();
    }

    @Test
    void aNewCustomerIsAlwaysActive() {
        when(customerRepository.save(any(TbCustomer.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThat(customerService.create(new CustomerRequest("Maria", null, null, false, null)).active()).isTrue();
    }

    @Test
    void updateWithStaleVersionThrowsConflict() {
        when(customerRepository.findById(1L)).thenReturn(Optional.of(maria(2)));

        assertThatThrownBy(() -> customerService.update(1L, new CustomerRequest("Other", null, null, true, 1L)))
                .isInstanceOf(ObjectOptimisticLockingFailureException.class);

        verify(customerRepository, never()).saveAndFlush(any());
    }

    @Test
    void setStatusChangesActiveOnly() {
        TbCustomer entity = maria(0);
        when(customerRepository.findById(1L)).thenReturn(Optional.of(entity));
        when(customerRepository.saveAndFlush(any(TbCustomer.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThat(customerService.setStatus(1L, false).active()).isFalse();
        assertThat(entity.getName()).isEqualTo("Maria Souza");
        assertThat(entity.getPhone()).isEqualTo("11999990000");
    }

    @Test
    void anUnknownCustomerIsNotFound() {
        when(customerRepository.findById(9L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> customerService.findById(9L)).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void onlySearchesThatLookLikeAPhoneAreComparedWithPhones() {
        assertThat(CustomerService.phoneDigits("(11) 99999-0000")).isEqualTo("11999990000");
        assertThat(CustomerService.phoneDigits("+55 11")).isEqualTo("5511");
        assertThat(CustomerService.phoneDigits("Maria 2")).isNull();
        assertThat(CustomerService.phoneDigits("-")).isNull();
    }

    @SuppressWarnings("unchecked")
    @Test
    void findPageSortsByNameWithIdTiebreakerAndRefusesOtherFields() {
        when(customerRepository.findAll(any(Specification.class), any(Pageable.class))).thenReturn(new PageImpl<TbCustomer>(List.of()));

        customerService.findPage(new CustomerPageRequest(null, null, null, null, null, null));

        ArgumentCaptor<Pageable> captor = ArgumentCaptor.forClass(Pageable.class);
        verify(customerRepository).findAll(any(Specification.class), captor.capture());
        assertThat(captor.getValue().getSort()).containsExactly(Sort.Order.asc("name"), Sort.Order.asc("id"));
        assertThatThrownBy(() -> customerService.findPage(new CustomerPageRequest(null, null, "email", null, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
