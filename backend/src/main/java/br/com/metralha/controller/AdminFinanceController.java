package br.com.metralha.controller;

import br.com.metralha.domain.enums.BoardPermission;
import br.com.metralha.domain.enums.CashEntryType;
import br.com.metralha.domain.enums.CostCenter;
import br.com.metralha.dto.FinanceDtos.*;
import br.com.metralha.security.AuthenticatedUser;
import br.com.metralha.service.BoardAccessService;
import br.com.metralha.service.FinanceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/api/admin/finance")
public class AdminFinanceController {

    private final FinanceService financeService;
    private final BoardAccessService boardAccessService;

    public AdminFinanceController(FinanceService financeService, BoardAccessService boardAccessService) {
        this.financeService = financeService;
        this.boardAccessService = boardAccessService;
    }

    @GetMapping("/cashbook")
    public CashbookSummaryResponse getCashbook(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @RequestParam(required = false) CostCenter costCenter,
            @RequestParam(required = false) CashEntryType entryType
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.getCashbook(costCenter, entryType);
    }

    @PostMapping("/cashbook")
    @ResponseStatus(HttpStatus.CREATED)
    public CashEntryResponse createCashEntry(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @Valid @RequestBody CreateCashEntryRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.createCashEntry(actor, body);
    }

    @GetMapping("/cashbook/export.csv")
    public ResponseEntity<byte[]> exportCashbookCsv(@AuthenticationPrincipal AuthenticatedUser actor) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        String csv = financeService.exportCashbookCsv();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"livro-caixa-metralha.csv\"")
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/receivables")
    public ReceivablesOverviewResponse getReceivables(@AuthenticationPrincipal AuthenticatedUser actor) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.getReceivablesOverview();
    }

    @GetMapping("/installment-plans")
    public List<InstallmentPlanResponse> listInstallmentPlans(@AuthenticationPrincipal AuthenticatedUser actor) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.listAllInstallmentPlans();
    }

    @PostMapping("/installments")
    @ResponseStatus(HttpStatus.CREATED)
    public InstallmentPlanResponse createInstallmentPlan(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @Valid @RequestBody CreateInstallmentPlanRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.createInstallmentPlan(actor, body);
    }

    @PostMapping("/installment-links")
    @ResponseStatus(HttpStatus.CREATED)
    public InstallmentPlanResponse createInstallmentLink(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @Valid @RequestBody CreateInstallmentLinkRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.createInstallmentLink(actor, body);
    }

    @PostMapping("/installments/{installmentId}/review")
    public InstallmentItemResponse reviewReceipt(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable Long installmentId,
            @Valid @RequestBody ReviewInstallmentRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.reviewReceipt(actor, installmentId, body);
    }

    @PostMapping("/installments/{installmentId}/pay")
    public InstallmentItemResponse manualPay(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable Long installmentId,
            @Valid @RequestBody ManualPayInstallmentRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.manualPayInstallment(actor, installmentId, body);
    }

    @GetMapping("/pos/shifts")
    public List<PosShiftResponse> listShifts(@AuthenticationPrincipal AuthenticatedUser actor) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.listPosShifts();
    }

    @PostMapping("/pos/shifts/open")
    @ResponseStatus(HttpStatus.CREATED)
    public PosShiftResponse openShift(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @Valid @RequestBody OpenPosShiftRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.openPosShift(actor, body);
    }

    @PostMapping("/pos/shifts/{shiftId}/close")
    public PosShiftResponse closeShift(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable Long shiftId,
            @Valid @RequestBody ClosePosShiftRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.closePosShift(actor, shiftId, body);
    }

    @PostMapping("/pos/sales")
    @ResponseStatus(HttpStatus.CREATED)
    public PosSaleResponse registerSale(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @Valid @RequestBody CreatePosSaleRequest body
    ) {
        boardAccessService.requirePermission(actor, BoardPermission.FINANCE);
        return financeService.registerPosSale(actor, body);
    }
}
