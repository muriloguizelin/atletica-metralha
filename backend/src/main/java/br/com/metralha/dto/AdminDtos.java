package br.com.metralha.dto;

import br.com.metralha.domain.enums.BoardPermission;
import br.com.metralha.domain.enums.BoardRole;
import br.com.metralha.domain.enums.ProductType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public final class AdminDtos {

    private AdminDtos() {
    }

    public record CreateVariantRequest(
            @NotBlank(message = "Informe o rótulo da variação ou lote")
            String label,

            @NotNull @Min(1)
            Integer batchOrder,

            @NotNull @Min(100)
            Integer priceCents,

            @NotNull @Min(100)
            Integer memberPriceCents,

            @NotNull @Min(0)
            Integer stockTotal
    ) {
    }

    public record CreateProductRequest(
            @NotBlank(message = "Informe o nome do produto")
            String name,

            @NotBlank(message = "Informe a categoria")
            String category,

            @NotBlank(message = "Informe a descrição")
            String description,

            @NotNull(message = "Informe o tipo")
            ProductType type,

            @NotNull @Min(100)
            Integer priceCents,

            @NotNull @Min(100)
            Integer memberPriceCents,

            String imageUrl,
            List<String> galleryUrls,
            boolean featured,

            @NotEmpty(message = "Cadastre ao menos uma variação ou lote")
            @Valid
            List<CreateVariantRequest> variants
    ) {
    }

    public record UpdateStockRequest(
            @NotNull(message = "Informe o estoque total")
            @Min(value = 0, message = "Estoque não pode ser negativo")
            Integer stockTotal,

            @NotNull(message = "Informe o preço")
            @Min(value = 100, message = "Preço mínimo é R$ 1,00")
            Integer priceCents,

            @NotNull(message = "Informe o preço de sócio")
            @Min(value = 100, message = "Preço de sócio mínimo é R$ 1,00")
            Integer memberPriceCents,

            boolean active
    ) {
    }

    public record DashboardSummaryResponse(
            long totalOrders,
            long paidOrders,
            long pendingOrders,
            long totalRevenueCents,
            long activeMembersCount,
            long lowStockVariantsCount
    ) {
    }

    public record UpdateProductRequest(
            @NotBlank(message = "Informe o nome do produto")
            String name,

            @NotBlank(message = "Informe a categoria")
            String category,

            @NotBlank(message = "Informe a descrição")
            String description,

            @NotNull(message = "Informe o tipo")
            ProductType type,

            @NotNull @Min(100)
            Integer priceCents,

            @NotNull @Min(100)
            Integer memberPriceCents,

            String imageUrl,
            List<String> galleryUrls,
            boolean featured,
            boolean active
    ) {
    }

    public record SaveMembershipPlanRequest(
            @NotBlank(message = "Informe o nome do plano")
            String name,

            @NotBlank(message = "Informe a descrição")
            String description,

            @NotNull @Min(100)
            Integer priceCents,

            @NotNull @Min(1)
            Integer durationDays,

            List<String> benefits,
            boolean active
    ) {
    }

    public record AdminPlanResponse(
            Long id,
            String code,
            String name,
            String description,
            Integer priceCents,
            Integer durationDays,
            List<String> benefits,
            boolean active
    ) {
    }

    public record AdminUserResponse(
            Long id,
            String name,
            String email,
            String cpf,
            String ra,
            br.com.metralha.domain.enums.UserRole role,
            BoardRole boardRole,
            List<String> boardPermissions,
            boolean activeMember,
            String activePlanName,
            java.time.Instant membershipEndsAt
    ) {
    }

    public record UpdateBoardAccessRequest(
            BoardRole boardRole,
            List<BoardPermission> permissions
    ) {
    }

    public record AddProductImageRequest(
            @NotBlank(message = "Informe a URL da imagem")
            String imageUrl
    ) {
    }

    public record GrantMembershipRequest(
            @NotNull(message = "Informe o plano")
            Long planId
    ) {
    }
}
