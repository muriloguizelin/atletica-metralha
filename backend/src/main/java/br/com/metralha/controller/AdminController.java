package br.com.metralha.controller;

import br.com.metralha.domain.enums.BoardPermission;
import br.com.metralha.domain.enums.UserRole;
import br.com.metralha.dto.AdminDtos.AddProductImageRequest;
import br.com.metralha.dto.AdminDtos.AdminPlanResponse;
import br.com.metralha.dto.AdminDtos.AdminUserResponse;
import br.com.metralha.dto.AdminDtos.CreateProductRequest;
import br.com.metralha.dto.AdminDtos.CreateVariantRequest;
import br.com.metralha.dto.AdminDtos.DashboardSummaryResponse;
import br.com.metralha.dto.AdminDtos.GrantMembershipRequest;
import br.com.metralha.dto.AdminDtos.SaveMembershipPlanRequest;
import br.com.metralha.dto.AdminDtos.UpdateBoardAccessRequest;
import br.com.metralha.dto.AdminDtos.UpdateProductRequest;
import br.com.metralha.dto.AdminDtos.UpdateStockRequest;
import br.com.metralha.dto.CatalogDtos.ProductResponse;
import br.com.metralha.dto.CouponDtos.CouponResponse;
import br.com.metralha.dto.CouponDtos.SaveCouponRequest;
import br.com.metralha.dto.OrderDtos.OrderResponse;
import br.com.metralha.security.AuthenticatedUser;
import br.com.metralha.service.AdminService;
import br.com.metralha.service.AuditLogService;
import br.com.metralha.service.AuditLogService.AuditLogResponse;
import br.com.metralha.service.BoardAccessService;
import br.com.metralha.service.CouponService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;
    private final CouponService couponService;
    private final BoardAccessService boardAccessService;
    private final AuditLogService auditLogService;

    public AdminController(
            AdminService adminService,
            CouponService couponService,
            BoardAccessService boardAccessService,
            AuditLogService auditLogService
    ) {
        this.adminService = adminService;
        this.couponService = couponService;
        this.boardAccessService = boardAccessService;
        this.auditLogService = auditLogService;
    }

    @GetMapping("/summary")
    public DashboardSummaryResponse summary() {
        return adminService.getSummary();
    }

    @GetMapping("/audit-logs")
    public List<AuditLogResponse> listAuditLogs(
            @AuthenticationPrincipal AuthenticatedUser current,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String search
    ) {
        boardAccessService.requirePermission(current, BoardPermission.AUDIT_LOGS);
        return auditLogService.listRecent(action, search);
    }

    @GetMapping("/products")
    public List<ProductResponse> listProducts(@AuthenticationPrincipal AuthenticatedUser current) {
        boardAccessService.requirePermission(current, BoardPermission.CATALOG);
        return adminService.listAllProducts();
    }

    @PostMapping("/products")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductResponse createProduct(
            @AuthenticationPrincipal AuthenticatedUser current,
            @Valid @RequestBody CreateProductRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.CATALOG);
        ProductResponse created = adminService.createProduct(request);
        auditLogService.record(
                current,
                "PRODUCT_CREATED",
                "PRODUCT",
                String.valueOf(created.id()),
                "Cadastrou o produto \"" + created.name() + "\" (" + created.variants().size() + " variação(ões))"
        );
        return created;
    }

    @PatchMapping("/variants/{variantId}")
    public ProductResponse updateVariantStock(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long variantId,
            @Valid @RequestBody UpdateStockRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.CATALOG);
        ProductResponse updated = adminService.updateVariantStock(variantId, request);
        auditLogService.record(
                current,
                "VARIANT_UPDATED",
                "VARIANT",
                String.valueOf(variantId),
                "Atualizou estoque/preço da variação #" + variantId + " em \"" + updated.name() + "\" (estoque=" + request.stockTotal() + ")"
        );
        return updated;
    }

    @PostMapping("/products/{productId}/variants")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductResponse addVariant(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long productId,
            @Valid @RequestBody CreateVariantRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.CATALOG);
        ProductResponse updated = adminService.addVariantToProduct(productId, request);
        auditLogService.record(
                current,
                "VARIANT_CREATED",
                "PRODUCT",
                String.valueOf(productId),
                "Adicionou a variação \"" + request.label() + "\" (estoque " + request.stockTotal() + ") em \"" + updated.name() + "\""
        );
        return updated;
    }

    @PatchMapping("/products/{productId}/image")
    public ProductResponse updateProductImage(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long productId,
            @RequestBody Map<String, String> body
    ) {
        boardAccessService.requirePermission(current, BoardPermission.CATALOG);
        ProductResponse updated = adminService.updateProductImage(productId, body.get("imageUrl"));
        auditLogService.record(
                current,
                "IMAGE_UPDATED",
                "PRODUCT",
                String.valueOf(productId),
                "Trocou a foto de capa de \"" + updated.name() + "\""
        );
        return updated;
    }

    @PostMapping("/products/{productId}/images")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductResponse addProductImage(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long productId,
            @Valid @RequestBody AddProductImageRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.CATALOG);
        ProductResponse updated = adminService.addProductImage(productId, request.imageUrl());
        auditLogService.record(
                current,
                "IMAGE_ADDED",
                "PRODUCT",
                String.valueOf(productId),
                "Adicionou foto na galeria de \"" + updated.name() + "\""
        );
        return updated;
    }

    @DeleteMapping("/products/{productId}/images/{imageId}")
    public ProductResponse deleteProductImage(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long productId,
            @PathVariable Long imageId
    ) {
        boardAccessService.requirePermission(current, BoardPermission.CATALOG);
        ProductResponse updated = adminService.deleteProductImage(productId, imageId);
        auditLogService.record(
                current,
                "IMAGE_DELETED",
                "PRODUCT",
                String.valueOf(productId),
                "Removeu foto #" + imageId + " da galeria de \"" + updated.name() + "\""
        );
        return updated;
    }

    @PatchMapping("/products/{productId}/images/{imageId}/cover")
    public ProductResponse setProductCoverImage(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long productId,
            @PathVariable Long imageId
    ) {
        boardAccessService.requirePermission(current, BoardPermission.CATALOG);
        ProductResponse updated = adminService.setProductCoverImage(productId, imageId);
        auditLogService.record(
                current,
                "IMAGE_UPDATED",
                "PRODUCT",
                String.valueOf(productId),
                "Definiu a foto #" + imageId + " como capa de \"" + updated.name() + "\""
        );
        return updated;
    }

    @PutMapping("/products/{productId}")
    public ProductResponse updateProduct(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long productId,
            @Valid @RequestBody UpdateProductRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.CATALOG);
        ProductResponse updated = adminService.updateProduct(productId, request);
        auditLogService.record(
                current,
                "PRODUCT_UPDATED",
                "PRODUCT",
                String.valueOf(productId),
                "Editou dados do produto \"" + updated.name() + "\" (ativo=" + updated.active() + ")"
        );
        return updated;
    }

    @DeleteMapping("/variants/{variantId}")
    public ProductResponse deleteVariant(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long variantId
    ) {
        boardAccessService.requirePermission(current, BoardPermission.CATALOG);
        ProductResponse updated = adminService.deleteVariant(variantId);
        auditLogService.record(
                current,
                "VARIANT_DELETED",
                "VARIANT",
                String.valueOf(variantId),
                "Removeu/inativou a variação #" + variantId + " de \"" + updated.name() + "\""
        );
        return updated;
    }

    @GetMapping("/plans")
    public List<AdminPlanResponse> listPlans(@AuthenticationPrincipal AuthenticatedUser current) {
        boardAccessService.requireAnyPermission(current, BoardPermission.PLANS, BoardPermission.USERS);
        return adminService.listAllPlans();
    }

    @PostMapping("/plans")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminPlanResponse createPlan(
            @AuthenticationPrincipal AuthenticatedUser current,
            @Valid @RequestBody SaveMembershipPlanRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.PLANS);
        AdminPlanResponse created = adminService.createPlan(request);
        auditLogService.record(
                current,
                "PLAN_CREATED",
                "PLAN",
                String.valueOf(created.id()),
                "Criou o plano de sócio \"" + created.name() + "\""
        );
        return created;
    }

    @PutMapping("/plans/{planId}")
    public AdminPlanResponse updatePlan(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long planId,
            @Valid @RequestBody SaveMembershipPlanRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.PLANS);
        AdminPlanResponse updated = adminService.updatePlan(planId, request);
        auditLogService.record(
                current,
                "PLAN_UPDATED",
                "PLAN",
                String.valueOf(planId),
                "Editou o plano de sócio \"" + updated.name() + "\""
        );
        return updated;
    }

    @GetMapping("/users")
    public List<AdminUserResponse> listUsers(@AuthenticationPrincipal AuthenticatedUser current) {
        boardAccessService.requirePermission(current, BoardPermission.USERS);
        return adminService.listAllUsers();
    }

    @PatchMapping("/users/{userId}/role")
    public AdminUserResponse updateUserRole(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long userId,
            @RequestParam UserRole role
    ) {
        boardAccessService.requireExecutive(current);
        AdminUserResponse updated = adminService.updateUserRole(userId, role);
        auditLogService.record(
                current,
                "BOARD_ROLE_UPDATED",
                "USER",
                String.valueOf(userId),
                "Alterou acesso de " + updated.name() + " (" + updated.email() + ") para "
                        + (updated.boardRole() != null ? updated.boardRole().getLabel() : "Aluno")
        );
        return updated;
    }

    @PutMapping("/users/{userId}/board-access")
    public AdminUserResponse updateUserBoardAccess(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long userId,
            @RequestBody UpdateBoardAccessRequest request
    ) {
        boardAccessService.requireExecutive(current);
        AdminUserResponse updated = adminService.updateUserBoardAccess(userId, request);
        String roleDesc = updated.boardRole() != null
                ? updated.boardRole().getLabel() + " [" + String.join(", ", updated.boardPermissions()) + "]"
                : "Removido da Diretoria (Aluno)";
        auditLogService.record(
                current,
                "BOARD_ROLE_UPDATED",
                "USER",
                String.valueOf(userId),
                "Definiu cargo de " + updated.name() + " (" + updated.email() + "): " + roleDesc
        );
        return updated;
    }

    @PostMapping("/users/{userId}/grant-membership")
    public AdminUserResponse grantMembership(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long userId,
            @Valid @RequestBody GrantMembershipRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.USERS);
        AdminUserResponse updated = adminService.grantManualMembership(userId, request.planId());
        auditLogService.record(
                current,
                "MEMBERSHIP_GRANTED",
                "USER",
                String.valueOf(userId),
                "Ativou associação manual (" + updated.activePlanName() + ") para " + updated.name()
        );
        return updated;
    }

    @GetMapping("/coupons")
    public List<CouponResponse> listCoupons(@AuthenticationPrincipal AuthenticatedUser current) {
        boardAccessService.requirePermission(current, BoardPermission.COUPONS);
        return couponService.listAll();
    }

    @PostMapping("/coupons")
    @ResponseStatus(HttpStatus.CREATED)
    public CouponResponse createCoupon(
            @AuthenticationPrincipal AuthenticatedUser current,
            @Valid @RequestBody SaveCouponRequest request
    ) {
        boardAccessService.requirePermission(current, BoardPermission.COUPONS);
        CouponResponse created = couponService.create(request);
        auditLogService.record(
                current,
                "COUPON_CREATED",
                "COUPON",
                String.valueOf(created.id()),
                "Criou o cupom \"" + created.code() + "\" (" + created.description() + ")"
        );
        return created;
    }

    @PatchMapping("/coupons/{couponId}/toggle")
    public CouponResponse toggleCoupon(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long couponId
    ) {
        boardAccessService.requirePermission(current, BoardPermission.COUPONS);
        CouponResponse updated = couponService.toggleActive(couponId);
        auditLogService.record(
                current,
                "COUPON_TOGGLED",
                "COUPON",
                String.valueOf(couponId),
                (updated.active() ? "Ativou" : "Desativou") + " o cupom \"" + updated.code() + "\""
        );
        return updated;
    }

    @DeleteMapping("/coupons/{couponId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCoupon(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long couponId
    ) {
        boardAccessService.requirePermission(current, BoardPermission.COUPONS);
        couponService.delete(couponId);
        auditLogService.record(
                current,
                "COUPON_DELETED",
                "COUPON",
                String.valueOf(couponId),
                "Excluiu permanentemente o cupom #" + couponId
        );
    }

    @GetMapping("/orders")
    public List<OrderResponse> listOrders(@AuthenticationPrincipal AuthenticatedUser current) {
        boardAccessService.requirePermission(current, BoardPermission.ORDERS);
        return adminService.listAllOrders();
    }

    @PatchMapping("/orders/{orderId}/delivered")
    public OrderResponse markDelivered(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long orderId,
            @RequestParam(defaultValue = "true") boolean delivered
    ) {
        boardAccessService.requirePermission(current, BoardPermission.ORDERS);
        OrderResponse updated = adminService.toggleOrderDelivered(orderId, delivered);
        auditLogService.record(
                current,
                "ORDER_DELIVERY_TOGGLED",
                "ORDER",
                updated.code(),
                (delivered ? "Deu baixa de entrega no pedido " : "Reabriu retirada do pedido ")
                        + updated.code() + " (" + updated.buyerName() + ")"
        );
        return updated;
    }

    @GetMapping(value = "/orders/export.csv", produces = "text/csv")
    public ResponseEntity<byte[]> exportOrdersCsv(@AuthenticationPrincipal AuthenticatedUser current) {
        boardAccessService.requirePermission(current, BoardPermission.ORDERS);
        String csv = adminService.exportOrdersCsv();
        auditLogService.record(
                current,
                "ORDERS_EXPORTED",
                "ORDER",
                "csv",
                "Exportou planilha CSV de pedidos"
        );
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"pedidos-metralha.csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }
}
