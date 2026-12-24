package com.pedrohenc.erp.repository;

import com.pedrohenc.erp.entity.TbCustomer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface CustomerRepository extends JpaRepository<TbCustomer, Long>, JpaSpecificationExecutor<TbCustomer> {
}
