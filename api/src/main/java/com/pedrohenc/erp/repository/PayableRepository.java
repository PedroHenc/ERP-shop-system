package com.pedrohenc.erp.repository;

import com.pedrohenc.erp.entity.PayableStatus;
import com.pedrohenc.erp.entity.TbPayable;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;

public interface PayableRepository extends JpaRepository<TbPayable, Long>, JpaSpecificationExecutor<TbPayable> {

    /** Locks the bill, so it is paid (or cancelled) once. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from TbPayable p where p.id = :id")
    Optional<TbPayable> findForUpdate(Long id);

    boolean existsByPurchaseOrderIdAndStatusNot(Long purchaseOrderId, PayableStatus status);

    /** With what each row shows, in one query. */
    @Override
    @EntityGraph(attributePaths = {"supplier", "purchaseOrder"})
    Page<TbPayable> findAll(Specification<TbPayable> specification, Pageable pageable);
}
