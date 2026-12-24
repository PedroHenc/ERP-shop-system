package com.pedrohenc.erp.service;

import com.pedrohenc.erp.dto.customer.CustomerPageRequest;
import com.pedrohenc.erp.dto.customer.CustomerPageResponse;
import com.pedrohenc.erp.dto.customer.CustomerRequest;
import com.pedrohenc.erp.dto.customer.CustomerResponse;
import com.pedrohenc.erp.entity.TbCustomer;
import com.pedrohenc.erp.exception.ResourceNotFoundException;
import com.pedrohenc.erp.repository.CustomerRepository;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class CustomerService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("name", "active");
    /** What a phone is typed with; a search with a letter in it is never compared with phones. */
    private static final Pattern PHONE_SEARCH = Pattern.compile("[0-9+().\\-\\s]+");

    private final CustomerRepository customerRepository;

    @Transactional(readOnly = true)
    public CustomerPageResponse findPage(CustomerPageRequest request) {
        if (!ALLOWED_SORT_FIELDS.contains(request.sortBy())) {
            throw new IllegalArgumentException("Invalid sort field: " + request.sortBy());
        }

        Page<TbCustomer> result = customerRepository.findAll(
                createSpecification(request),
                PageRequest.of(request.page(), request.size(), Sort.by(Sort.Direction.fromString(request.direction()), request.sortBy())
                        .and(Sort.by(Sort.Direction.ASC, "id")))
        );

        return new CustomerPageResponse(
                result.getContent().stream().map(this::toResponse).toList(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                result.isLast()
        );
    }

    @Transactional(readOnly = true)
    public CustomerResponse findById(Long id) {
        return toResponse(findEntityById(id));
    }

    /** A new customer is always active: deactivating takes the write permission, which a cashier lacks. */
    @Transactional
    public CustomerResponse create(CustomerRequest request) {
        TbCustomer customer = new TbCustomer();
        apply(customer, request);
        customer.setActive(true);
        return toResponse(customerRepository.save(customer));
    }

    @Transactional
    public CustomerResponse update(Long id, CustomerRequest request) {
        TbCustomer customer = findEntityById(id);
        if (request.version() != null && !request.version().equals(customer.getVersion())) {
            throw new ObjectOptimisticLockingFailureException(TbCustomer.class, id);
        }

        apply(customer, request);
        return toResponse(customerRepository.saveAndFlush(customer));
    }

    @Transactional
    public CustomerResponse setStatus(Long id, boolean active) {
        TbCustomer customer = findEntityById(id);
        customer.setActive(active);
        return toResponse(customerRepository.saveAndFlush(customer));
    }

    /** The request already trimmed its texts and turned blank ones into null. */
    private static void apply(TbCustomer customer, CustomerRequest request) {
        customer.setName(request.name());
        customer.setPhone(request.phone());
        customer.setEmail(request.email());
        customer.setActive(request.active());
    }

    private TbCustomer findEntityById(Long id) {
        return customerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Customer", id));
    }

    /** The digits of a search that looks like a phone, or null when it is something else. */
    static String phoneDigits(String search) {
        if (!PHONE_SEARCH.matcher(search).matches()) {
            return null;
        }
        String digits = search.replaceAll("[^0-9]", "");
        return digits.isEmpty() ? null : digits;
    }

    private Specification<TbCustomer> createSpecification(CustomerPageRequest request) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (StringUtils.hasText(request.search())) {
                String search = request.search().trim();
                String pattern = LikePatterns.containsIgnoreCase(search);
                List<Predicate> matches = new ArrayList<>(List.of(
                        cb.like(cb.lower(root.get("name")), pattern, LikePatterns.ESCAPE),
                        cb.like(cb.lower(root.get("email")), pattern, LikePatterns.ESCAPE)
                ));
                String digits = phoneDigits(search);
                if (digits != null) {
                    // Phones are kept as typed: compare digits only, so (11) 99999-0000 and 11999990000 match.
                    Expression<String> phone = cb.function("regexp_replace", String.class, root.get("phone"),
                            cb.literal("[^0-9]"), cb.literal(""), cb.literal("g"));
                    matches.add(cb.like(phone, "%" + digits + "%"));
                }
                predicates.add(cb.or(matches.toArray(new Predicate[0])));
            }
            if (request.active() != null) {
                predicates.add(cb.equal(root.get("active"), request.active()));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private CustomerResponse toResponse(TbCustomer customer) {
        return new CustomerResponse(
                customer.getId(), customer.getVersion(), customer.getName(), customer.getPhone(), customer.getEmail(),
                customer.getActive(), customer.getCreatedDate(), customer.getLastModifiedDate()
        );
    }
}
