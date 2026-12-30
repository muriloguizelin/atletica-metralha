package br.com.metralha.dto;

import br.com.metralha.domain.enums.CashEntryType;
import br.com.metralha.domain.enums.CostCenter;
import br.com.metralha.domain.enums.InstallmentPlanSetupStatus;
import br.com.metralha.domain.enums.InstallmentStatus;
import br.com.metralha.domain.enums.PaymentMethod;
import br.com.metralha.domain.enums.PosShiftStatus;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class FinanceDtos {

    private FinanceDtos() {
    }

    public record CreateCashEntryRequest(
            @NotNull CashEntryType entryType,
            @NotNull CostCenter costCenter,
            @NotNull PaymentMethod paymentMethod,
            @NotNull @Min(1) Integer grossCents,
            @Min(0) Integer feeCents,
            @NotBlank @Size(max = 255) String description,
            LocalDate entryDate,
            @Size(max = 80) String referenceCode
    ) {
    }

    public record CashEntryResponse(
            Long id,
            CashEntryType entryType,
            CostCenter costCenter,
            PaymentMethod paymentMethod,
            int grossCents,
            int feeCents,
            int netCents,
            String description,
            LocalDate entryDate,
            String referenceCode,
            String createdByName,
            Instant createdAt
    ) {
    }

    public record CashbookSummaryResponse(
            int totalIncomeNetCents,
            int totalExpenseNetCents,
            int balanceCents,
            int totalFeesCents,
            Map<String, Integer> balanceByCostCenter,
            List<CashEntryResponse> entries
    ) {
    }

    public record CreateInstallmentPlanRequest(
            @NotNull Long userId,
            @NotBlank @Size(max = 160) String title,
            @Size(max = 500) String description,
            @NotNull @Min(100) Integer totalCents,
            @NotNull @Min(1) Integer installmentsCount,
            @NotNull LocalDate firstDueDate
    ) {
    }

    public record CreateInstallmentLinkRequest(
            @NotBlank @Size(max = 160) String title,
            @Size(max = 500) String description,
            @NotNull @Min(100) Integer totalCents,
            @NotNull @Min(1) Integer installmentsCount,
            LocalDate maxDueDate
    ) {
    }

    public record CompleteInstallmentLinkRequest(
            @NotBlank @Size(min = 3, max = 160) String payerName,
            @Size(max = 30) String payerPhone,
            @NotEmpty List<@NotNull LocalDate> dueDates
    ) {
    }

    public record PublicInstallmentPlanResponse(
            String publicToken,
            InstallmentPlanSetupStatus setupStatus,
            String title,
            String description,
            int totalCents,
            int installmentsCount,
            LocalDate maxDueDate,
            String payerName,
            String payerPhone,
            List<Integer> suggestedAmountsCents,
            List<InstallmentItemResponse> installments
    ) {
    }

    public record ReviewInstallmentRequest(
            @NotNull Boolean approve,
            @Min(0) Integer paidCents,
            @Size(max = 500) String notes
    ) {
    }

    public record ManualPayInstallmentRequest(
            @NotNull @Min(1) Integer paidCents,
            @NotNull PaymentMethod paymentMethod,
            @Size(max = 300) String notes
    ) {
    }

    public record InstallmentItemResponse(
            Long id,
            Long planId,
            String planTitle,
            Long userId,
            String userName,
            String userEmail,
            String userPhone,
            int installmentNumber,
            int totalInstallments,
            int amountCents,
            int paidCents,
            int remainingCents,
            LocalDate dueDate,
            boolean overdue,
            long daysOverdue,
            InstallmentStatus status,
            String receiptUrl,
            Instant receiptSubmittedAt,
            String reviewNotes,
            String reviewedByName,
            Instant reviewedAt
    ) {
    }

    public record InstallmentPlanResponse(
            Long id,
            Long userId,
            String userName,
            String userEmail,
            String userPhone,
            String publicToken,
            InstallmentPlanSetupStatus setupStatus,
            LocalDate maxDueDate,
            String title,
            String description,
            int totalCents,
            int installmentsCount,
            Instant createdAt,
            List<InstallmentItemResponse> installments
    ) {
    }

    public record ReceivablesOverviewResponse(
            int openTotalCents,
            int currentCents,
            int overdue1To15Cents,
            int overdue16To30Cents,
            int overdue31PlusCents,
            long pendingReceiptReviewCount,
            List<InstallmentItemResponse> installments
    ) {
    }

    public record OpenPosShiftRequest(
            @NotNull @Min(0) Integer openingFloatCents,
            @Size(max = 500) String notes
    ) {
    }

    public record ClosePosShiftRequest(
            @NotNull @Min(0) Integer countedCashCents,
            @Size(max = 500) String notes
    ) {
    }

    public record PosSaleItemRequest(
            @NotNull Long variantId,
            @NotNull @Min(1) Integer quantity,
            Boolean memberPrice
    ) {
    }

    public record CreatePosSaleRequest(
            @Size(max = 120) String buyerName,
            @NotNull PaymentMethod paymentMethod,
            @Min(0) Integer feeCents,
            CostCenter costCenter,
            @NotEmpty List<PosSaleItemRequest> items
    ) {
    }

    public record PosSaleResponse(
            Long id,
            Long shiftId,
            String operatorName,
            String buyerName,
            PaymentMethod paymentMethod,
            int grossCents,
            int feeCents,
            int netCents,
            String itemsSummary,
            Instant createdAt
    ) {
    }

    public record PosShiftResponse(
            Long id,
            String operatorName,
            PosShiftStatus status,
            int openingFloatCents,
            int expectedCashCents,
            Integer countedCashCents,
            Integer differenceCents,
            int salesCount,
            int totalSalesGrossCents,
            int totalFeesCents,
            String notes,
            Instant openedAt,
            Instant closedAt,
            List<PosSaleResponse> sales
    ) {
    }
}
