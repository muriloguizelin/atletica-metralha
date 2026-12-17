package br.com.metralha.dto;

import br.com.metralha.domain.enums.OrderItemType;
import br.com.metralha.domain.enums.OrderStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;

public final class OrderDtos {

    private OrderDtos() {
    }

    public record CreateOrderItemRequest(
            @NotNull(message = "Tipo do item é obrigatório")
            OrderItemType itemType,

            @NotNull(message = "Referência do item é obrigatória")
            Long referenceId,

            @NotNull(message = "Quantidade é obrigatória")
            @Min(value = 1, message = "Quantidade mínima é 1")
            Integer quantity,

            String metadataJson
    ) {
    }

    public record CreateOrderRequest(
            @NotEmpty(message = "Informe pelo menos um item no pedido")
            @Valid
            List<CreateOrderItemRequest> items,
            String couponCode
    ) {
    }

    public record OrderItemResponse(
            Long id,
            OrderItemType itemType,
            Long referenceId,
            String title,
            String variantLabel,
            Integer quantity,
            Integer unitPriceCents,
            String metadataJson
    ) {
    }

    public record OrderResponse(
            Long id,
            String code,
            OrderStatus status,
            Integer totalCents,
            String couponCode,
            Integer discountCents,
            boolean memberDiscountApplied,
            boolean delivered,
            Instant deliveredAt,
            String checkoutUrl,
            boolean sandboxPayment,
            Instant expiresAt,
            Instant createdAt,
            String buyerName,
            String buyerEmail,
            String buyerCpf,
            String buyerRa,
            List<OrderItemResponse> items
    ) {
    }

    public record SimulatePaymentRequest(
            @NotNull(message = "Informe o status simulado (approved, rejected ou refunded)")
            String status
    ) {
    }
}
