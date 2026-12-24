package com.pedrohenc.erp.security;

import java.util.Set;

public final class Roles {

    public static final String ANY = "hasAnyRole('ADMIN','MANAGER','CASHIER','STOCK')";
    public static final String CATALOG_WRITE = "hasAnyRole('ADMIN','MANAGER','STOCK')";
    /** Recording stock movements and reading their history. */
    public static final String STOCK_MOVE = CATALOG_WRITE;
    public static final String SUPPLIER_READ = CATALOG_WRITE;
    // Mirrors SUPPLIER_READ as granted authorities, for programmatic checks
    public static final Set<String> SUPPLIER_READ_AUTHORITIES = Set.of("ROLE_ADMIN", "ROLE_MANAGER", "ROLE_STOCK");
    /** Who sees what products cost (the roles that edit the catalog), for programmatic checks. */
    public static final Set<String> COST_READ_AUTHORITIES = SUPPLIER_READ_AUTHORITIES;
    public static final String SUPPLIER_WRITE = "hasAnyRole('ADMIN','MANAGER')";
    /** Reading purchase orders and receiving them (the stock team checks what arrives). */
    public static final String PURCHASE_READ = CATALOG_WRITE;
    /** Creating, editing, sending and cancelling purchase orders. */
    public static final String PURCHASE_WRITE = "hasAnyRole('ADMIN','MANAGER')";
    /** Selling at the point of sale and reading sales. */
    public static final String SALES = "hasAnyRole('ADMIN','MANAGER','CASHIER')";
    /** Cancelling a sale (returns its stock). */
    public static final String SALES_CANCEL = "hasAnyRole('ADMIN','MANAGER')";
    /** Finding a customer for a sale and reading their purchases: whoever reads sales. */
    public static final String CUSTOMER_READ = SALES;
    /** Registering a customer, which the cashier does during a sale. */
    public static final String CUSTOMER_CREATE = SALES;
    /** Editing and (de)activating customers. */
    public static final String CUSTOMER_WRITE = "hasAnyRole('ADMIN','MANAGER')";
    /** The reports (values of stock and movements). */
    public static final String REPORTS = "hasAnyRole('ADMIN','MANAGER')";
    public static final String ADMIN = "hasRole('ADMIN')";

    private Roles() {
    }
}