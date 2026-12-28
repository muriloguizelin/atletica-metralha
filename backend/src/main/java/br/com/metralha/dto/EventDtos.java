package br.com.metralha.dto;

import br.com.metralha.domain.enums.TicketStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class EventDtos {

    private EventDtos() {
    }

    public record EventBatchResponse(
            Long id,
            String name,
            int batchOrder,
            int priceCents,
            int memberPriceCents,
            int quantityTotal,
            int quantitySold,
            int available,
            boolean combo,
            int comboSize,
            boolean active,
            boolean currentForSale
    ) {
    }

    public record EventResponse(
            Long id,
            String slug,
            String title,
            String description,
            String venue,
            Instant eventDate,
            String bannerUrl,
            boolean active,
            int totalSold,
            int checkedInCount,
            List<EventBatchResponse> batches
    ) {
    }

    public record CreateEventRequest(
            @NotBlank @Size(max = 160) String title,
            @Size(max = 2000) String description,
            @NotBlank @Size(max = 180) String venue,
            @NotNull Instant eventDate,
            @Size(max = 500) String bannerUrl,
            Boolean active
    ) {
    }

    public record CreateBatchRequest(
            @NotBlank @Size(max = 120) String name,
            @NotNull @Min(1) Integer batchOrder,
            @NotNull @Min(0) Integer priceCents,
            @NotNull @Min(0) Integer memberPriceCents,
            @NotNull @Min(1) Integer quantityTotal,
            Boolean combo,
            @Min(1) @Max(20) Integer comboSize
    ) {
    }

    public record PurchaseTicketsRequest(
            @NotNull Long batchId,
            @NotNull @Min(1) @Max(10) Integer quantity,
            @NotBlank @Size(max = 120) String holderName,
            @Size(max = 18) String holderCpf,
            @Size(max = 160) String holderEmail,
            @Size(max = 40) String promoterCode
    ) {
    }

    public record TransferTicketRequest(
            @NotBlank @Size(max = 120) String newHolderName,
            @Size(max = 18) String newHolderCpf,
            @Size(max = 160) String newHolderEmail
    ) {
    }

    public record TicketResponse(
            Long id,
            Long eventId,
            String eventTitle,
            String eventVenue,
            Instant eventDate,
            String batchName,
            String holderName,
            String holderCpf,
            String holderEmail,
            String qrToken,
            int unitPriceCents,
            TicketStatus status,
            String promoterCode,
            Instant checkedInAt,
            String checkedInByName,
            Instant transferredAt,
            Instant createdAt
    ) {
    }

    public record CheckInRequest(
            @NotBlank String qrToken
    ) {
    }

    public record CheckInResponse(
            boolean valid,
            boolean alreadyUsed,
            String message,
            TicketResponse ticket
    ) {
    }

    public record CreatePromoterRequest(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Size(max = 40) String code,
            @Size(max = 160) String email,
            @Size(max = 30) String phone,
            @NotNull @Min(0) @Max(50) Integer commissionPercent
    ) {
    }

    public record PromoterReportResponse(
            Long id,
            String name,
            String code,
            String email,
            String phone,
            int commissionPercent,
            boolean active,
            int ticketsSold,
            int grossRevenueCents,
            int commissionCents,
            String sharePath
    ) {
    }
}
