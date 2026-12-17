package br.com.metralha.dto;

import br.com.metralha.domain.enums.CouponDiscountType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;

public final class CouponDtos {

    private CouponDtos() {
    }

    public record ValidateCouponRequest(
            @NotBlank(message = "Informe o código do cupom")
            String code,

            @NotNull(message = "Informe o subtotal")
            @Min(value = 100, message = "Subtotal inválido")
            Integer subtotalCents
    ) {
    }

    public record CouponValidationResponse(
            boolean valid,
            String code,
            String description,
            CouponDiscountType discountType,
            Integer discountValue,
            Integer discountCents,
            Integer finalTotalCents
    ) {
    }

    public record CouponResponse(
            Long id,
            String code,
            String description,
            CouponDiscountType discountType,
            Integer discountValue,
            Integer minOrderCents,
            Integer maxUses,
            Integer usedCount,
            Instant expiresAt,
            boolean active,
            Instant createdAt
    ) {
    }

    public record SaveCouponRequest(
            @NotBlank(message = "Informe o código do cupom")
            String code,

            @NotBlank(message = "Informe a descrição do cupom")
            String description,

            @NotNull(message = "Informe o tipo de desconto")
            CouponDiscountType discountType,

            @NotNull(message = "Informe o valor do desconto")
            @Min(value = 1, message = "Valor do desconto deve ser maior que zero")
            Integer discountValue,

            @Min(value = 0, message = "Pedido mínimo não pode ser negativo")
            Integer minOrderCents,

            @Min(value = 1, message = "Limite de usos deve ser pelo menos 1")
            Integer maxUses,

            Instant expiresAt,
            boolean active
    ) {
    }
}
