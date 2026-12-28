package br.com.metralha.domain.enums;

import java.util.List;

public enum BoardRole {
    PRESIDENTE("Presidente", true, List.of(
            BoardPermission.ORDERS,
            BoardPermission.CATALOG,
            BoardPermission.COUPONS,
            BoardPermission.PLANS,
            BoardPermission.SPORTS,
            BoardPermission.FINANCE,
            BoardPermission.EVENTS,
            BoardPermission.SITE,
            BoardPermission.USERS,
            BoardPermission.AUDIT_LOGS
    )),
    VICE_PRESIDENTE("Vice-Presidente", true, List.of(
            BoardPermission.ORDERS,
            BoardPermission.CATALOG,
            BoardPermission.COUPONS,
            BoardPermission.PLANS,
            BoardPermission.SPORTS,
            BoardPermission.FINANCE,
            BoardPermission.EVENTS,
            BoardPermission.SITE,
            BoardPermission.USERS,
            BoardPermission.AUDIT_LOGS
    )),
    SECRETARIO("Secretário", true, List.of(
            BoardPermission.ORDERS,
            BoardPermission.CATALOG,
            BoardPermission.COUPONS,
            BoardPermission.PLANS,
            BoardPermission.SPORTS,
            BoardPermission.FINANCE,
            BoardPermission.EVENTS,
            BoardPermission.SITE,
            BoardPermission.USERS,
            BoardPermission.AUDIT_LOGS
    )),
    FINANCEIRO("Financeiro", false, List.of(
            BoardPermission.FINANCE,
            BoardPermission.ORDERS,
            BoardPermission.COUPONS,
            BoardPermission.PLANS
    )),
    ESPORTES("Esportes", false, List.of(
            BoardPermission.SPORTS,
            BoardPermission.CATALOG
    )),
    EVENTOS("Eventos", false, List.of(
            BoardPermission.EVENTS,
            BoardPermission.CATALOG,
            BoardPermission.COUPONS,
            BoardPermission.ORDERS
    ));

    private final String label;
    private final boolean fullAccess;
    private final List<BoardPermission> defaultPermissions;

    BoardRole(String label, boolean fullAccess, List<BoardPermission> defaultPermissions) {
        this.label = label;
        this.fullAccess = fullAccess;
        this.defaultPermissions = defaultPermissions;
    }

    public String getLabel() {
        return label;
    }

    public boolean isFullAccess() {
        return fullAccess;
    }

    public List<BoardPermission> getDefaultPermissions() {
        return defaultPermissions;
    }
}
