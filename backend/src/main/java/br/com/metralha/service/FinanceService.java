package br.com.metralha.service;

import br.com.metralha.domain.entity.CashEntry;
import br.com.metralha.domain.entity.Installment;
import br.com.metralha.domain.entity.InstallmentPlan;
import br.com.metralha.domain.entity.PosSale;
import br.com.metralha.domain.entity.PosShift;
import br.com.metralha.domain.entity.ProductVariant;
import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.BoardPermission;
import br.com.metralha.domain.enums.CashEntryType;
import br.com.metralha.domain.enums.CostCenter;
import br.com.metralha.domain.enums.InstallmentPlanSetupStatus;
import br.com.metralha.domain.enums.InstallmentStatus;
import br.com.metralha.domain.enums.PaymentMethod;
import br.com.metralha.domain.enums.PosShiftStatus;
import br.com.metralha.dto.FinanceDtos.*;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.exception.ResourceNotFoundException;
import br.com.metralha.repository.CashEntryRepository;
import br.com.metralha.repository.InstallmentPlanRepository;
import br.com.metralha.repository.InstallmentRepository;
import br.com.metralha.repository.PosSaleRepository;
import br.com.metralha.repository.PosShiftRepository;
import br.com.metralha.repository.ProductVariantRepository;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.security.AuthenticatedUser;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class FinanceService {

    private final CashEntryRepository cashEntryRepository;
    private final InstallmentPlanRepository planRepository;
    private final InstallmentRepository installmentRepository;
    private final PosShiftRepository shiftRepository;
    private final PosSaleRepository saleRepository;
    private final ProductVariantRepository variantRepository;
    private final UserRepository userRepository;
    private final BoardAccessService boardAccessService;
    private final AuditLogService auditLogService;

    public FinanceService(
            CashEntryRepository cashEntryRepository,
            InstallmentPlanRepository planRepository,
            InstallmentRepository installmentRepository,
            PosShiftRepository shiftRepository,
            PosSaleRepository saleRepository,
            ProductVariantRepository variantRepository,
            UserRepository userRepository,
            BoardAccessService boardAccessService,
            AuditLogService auditLogService
    ) {
        this.cashEntryRepository = cashEntryRepository;
        this.planRepository = planRepository;
        this.installmentRepository = installmentRepository;
        this.shiftRepository = shiftRepository;
        this.saleRepository = saleRepository;
        this.variantRepository = variantRepository;
        this.userRepository = userRepository;
        this.boardAccessService = boardAccessService;
        this.auditLogService = auditLogService;
    }

    // ==================== LIVRO-CAIXA ====================

    @Transactional(readOnly = true)
    public CashbookSummaryResponse getCashbook(CostCenter filterCenter, CashEntryType filterType) {
        List<CashEntry> all = cashEntryRepository.findAllByOrderByEntryDateDescIdDesc();
        int totalIncome = 0;
        int totalExpense = 0;
        int totalFees = 0;
        Map<String, Integer> byCenter = new LinkedHashMap<>();
        for (CostCenter cc : CostCenter.values()) {
            byCenter.put(cc.name(), 0);
        }

        List<CashEntryResponse> filtered = new ArrayList<>();
        for (CashEntry e : all) {
            if (filterCenter != null && e.getCostCenter() != filterCenter) continue;
            if (filterType != null && e.getEntryType() != filterType) continue;

            totalFees += e.getFeeCents();
            if (e.getEntryType() == CashEntryType.INCOME) {
                totalIncome += e.getNetCents();
                byCenter.merge(e.getCostCenter().name(), e.getNetCents(), Integer::sum);
            } else {
                totalExpense += e.getNetCents();
                byCenter.merge(e.getCostCenter().name(), -e.getNetCents(), Integer::sum);
            }
            filtered.add(toCashEntryResponse(e));
        }

        return new CashbookSummaryResponse(
                totalIncome,
                totalExpense,
                totalIncome - totalExpense,
                totalFees,
                byCenter,
                filtered
        );
    }

    @Transactional
    public CashEntryResponse createCashEntry(AuthenticatedUser actor, CreateCashEntryRequest req) {
        User operator = userRepository.findById(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
        int fee = req.feeCents() != null ? req.feeCents() : 0;
        if (fee > req.grossCents()) {
            throw new BusinessException("A taxa não pode ser maior que o valor bruto.", HttpStatus.BAD_REQUEST);
        }

        CashEntry entry = new CashEntry();
        entry.setEntryType(req.entryType());
        entry.setCostCenter(req.costCenter());
        entry.setPaymentMethod(req.paymentMethod());
        entry.setGrossCents(req.grossCents());
        entry.setFeeCents(fee);
        entry.setNetCents(req.entryType() == CashEntryType.INCOME ? req.grossCents() - fee : req.grossCents() + fee);
        entry.setDescription(req.description().trim());
        entry.setEntryDate(req.entryDate() != null ? req.entryDate() : LocalDate.now());
        entry.setReferenceCode(trimOrNull(req.referenceCode()));
        entry.setCreatedBy(operator);

        CashEntry saved = cashEntryRepository.save(entry);
        auditLogService.record(
                actor,
                "CASH_ENTRY_CREATED",
                "CashEntry",
                String.valueOf(saved.getId()),
                saved.getEntryType() + " " + saved.getCostCenter() + " R$ " + formatCents(saved.getNetCents()) + " — " + saved.getDescription()
        );
        return toCashEntryResponse(saved);
    }

    @Transactional(readOnly = true)
    public String exportCashbookCsv() {
        List<CashEntry> entries = cashEntryRepository.findAllByOrderByEntryDateDescIdDesc();
        StringBuilder sb = new StringBuilder("\uFEFFData;Tipo;Centro de Custo;Forma;Bruto (R$);Taxa (R$);Liquido (R$);Descricao;Referencia\n");
        for (CashEntry e : entries) {
            sb.append(e.getEntryDate()).append(';')
                    .append(e.getEntryType() == CashEntryType.INCOME ? "Entrada" : "Saida").append(';')
                    .append(e.getCostCenter().name()).append(';')
                    .append(e.getPaymentMethod().name()).append(';')
                    .append(formatCents(e.getGrossCents())).append(';')
                    .append(formatCents(e.getFeeCents())).append(';')
                    .append(formatCents(e.getNetCents())).append(';')
                    .append(csvEscape(e.getDescription())).append(';')
                    .append(csvEscape(e.getReferenceCode() != null ? e.getReferenceCode() : "")).append('\n');
        }
        return sb.toString();
    }

    // ==================== CONTAS A RECEBER, AGING E PARCELAMENTO PIX ====================

    @Transactional
    public InstallmentPlanResponse createInstallmentPlan(AuthenticatedUser actor, CreateInstallmentPlanRequest req) {
        if (req.installmentsCount() < 1 || req.installmentsCount() > 24) {
            throw new BusinessException("Quantidade de parcelas deve ser entre 1 e 24.", HttpStatus.BAD_REQUEST);
        }
        User student = userRepository.findById(req.userId())
                .orElseThrow(() -> new ResourceNotFoundException("Aluno não encontrado."));
        User creator = userRepository.findById(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Operador não encontrado."));

        InstallmentPlan plan = new InstallmentPlan();
        plan.setUser(student);
        plan.setPayerName(student.getName());
        plan.setPayerPhone(student.getPhone());
        plan.setPublicToken(generatePublicToken());
        plan.setSetupStatus(InstallmentPlanSetupStatus.ACTIVE);
        plan.setTitle(req.title().trim());
        plan.setDescription(trimOrNull(req.description()));
        plan.setTotalCents(req.totalCents());
        plan.setInstallmentsCount(req.installmentsCount());
        plan.setCreatedBy(creator);

        List<Integer> amounts = splitAmountsCents(req.totalCents(), req.installmentsCount());
        for (int i = 1; i <= req.installmentsCount(); i++) {
            Installment inst = new Installment();
            inst.setPlan(plan);
            inst.setInstallmentNumber(i);
            inst.setAmountCents(amounts.get(i - 1));
            inst.setPaidCents(0);
            inst.setDueDate(req.firstDueDate().plusMonths(i - 1L));
            inst.setStatus(InstallmentStatus.OPEN);
            plan.getInstallments().add(inst);
        }

        InstallmentPlan saved = planRepository.save(plan);
        auditLogService.record(
                actor,
                "INSTALLMENT_PLAN_CREATED",
                "InstallmentPlan",
                String.valueOf(saved.getId()),
                "Parcelamento \"" + saved.getTitle() + "\" para " + student.getName()
                        + " (" + saved.getInstallmentsCount() + "x, total R$ " + formatCents(saved.getTotalCents()) + ")"
        );
        return toPlanResponse(saved);
    }

    @Transactional
    public InstallmentPlanResponse createInstallmentLink(AuthenticatedUser actor, CreateInstallmentLinkRequest req) {
        if (req.installmentsCount() < 1 || req.installmentsCount() > 24) {
            throw new BusinessException("Quantidade de parcelas deve ser entre 1 e 24.", HttpStatus.BAD_REQUEST);
        }
        if (req.maxDueDate() != null && req.maxDueDate().isBefore(LocalDate.now())) {
            throw new BusinessException("A data limite não pode ser anterior a hoje.", HttpStatus.BAD_REQUEST);
        }
        User creator = userRepository.findById(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Operador não encontrado."));

        InstallmentPlan plan = new InstallmentPlan();
        plan.setUser(null);
        plan.setPublicToken(generatePublicToken());
        plan.setSetupStatus(InstallmentPlanSetupStatus.PENDING_SETUP);
        plan.setTitle(req.title().trim());
        plan.setDescription(trimOrNull(req.description()));
        plan.setTotalCents(req.totalCents());
        plan.setInstallmentsCount(req.installmentsCount());
        plan.setMaxDueDate(req.maxDueDate());
        plan.setCreatedBy(creator);

        InstallmentPlan saved = planRepository.save(plan);
        auditLogService.record(
                actor,
                "INSTALLMENT_LINK_CREATED",
                "InstallmentPlan",
                String.valueOf(saved.getId()),
                "Link de parcelamento \"" + saved.getTitle() + "\" (" + saved.getInstallmentsCount()
                        + "x, total R$ " + formatCents(saved.getTotalCents()) + ")"
        );
        return toPlanResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<InstallmentPlanResponse> listAllInstallmentPlans() {
        return planRepository.findAllWithUserAndInstallments().stream()
                .map(this::toPlanResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PublicInstallmentPlanResponse getPublicInstallmentPlan(String token) {
        InstallmentPlan plan = planRepository.findByPublicTokenWithDetails(token)
                .orElseThrow(() -> new ResourceNotFoundException("Link de parcelamento não encontrado."));
        return toPublicPlanResponse(plan);
    }

    @Transactional
    public PublicInstallmentPlanResponse completePublicInstallmentPlan(String token, CompleteInstallmentLinkRequest req) {
        InstallmentPlan plan = planRepository.findByPublicTokenForUpdate(token)
                .orElseThrow(() -> new ResourceNotFoundException("Link de parcelamento não encontrado."));

        if (plan.getSetupStatus() != InstallmentPlanSetupStatus.PENDING_SETUP) {
            throw new BusinessException("Este link de parcelamento já foi preenchido e confirmado.", HttpStatus.CONFLICT);
        }

        String payerName = req.payerName() != null ? req.payerName().trim() : "";
        if (payerName.length() < 3) {
            throw new BusinessException("Informe seu nome completo.", HttpStatus.BAD_REQUEST);
        }

        List<LocalDate> dates = req.dueDates();
        if (dates == null || dates.size() != plan.getInstallmentsCount()) {
            throw new BusinessException(
                    "Informe exatamente " + plan.getInstallmentsCount() + " data(s) de vencimento.",
                    HttpStatus.BAD_REQUEST
            );
        }

        LocalDate today = LocalDate.now();
        LocalDate maxDue = plan.getMaxDueDate();
        LocalDate previous = null;
        for (int i = 0; i < dates.size(); i++) {
            LocalDate d = dates.get(i);
            if (d == null) {
                throw new BusinessException("Informe todas as datas das parcelas.", HttpStatus.BAD_REQUEST);
            }
            if (d.isBefore(today)) {
                throw new BusinessException("A data da parcela " + (i + 1) + " não pode ser anterior a hoje.", HttpStatus.BAD_REQUEST);
            }
            if (maxDue != null && d.isAfter(maxDue)) {
                throw new BusinessException("A data da parcela " + (i + 1) + " ultrapassa o prazo limite (" + maxDue + ").", HttpStatus.BAD_REQUEST);
            }
            if (previous != null && d.isBefore(previous)) {
                throw new BusinessException("As datas das parcelas devem estar em ordem cronológica.", HttpStatus.BAD_REQUEST);
            }
            previous = d;
        }

        plan.setPayerName(payerName);
        plan.setPayerPhone(trimOrNull(req.payerPhone()));
        plan.setSetupStatus(InstallmentPlanSetupStatus.ACTIVE);

        List<Integer> amounts = splitAmountsCents(plan.getTotalCents(), plan.getInstallmentsCount());
        for (int i = 1; i <= plan.getInstallmentsCount(); i++) {
            Installment inst = new Installment();
            inst.setPlan(plan);
            inst.setInstallmentNumber(i);
            inst.setAmountCents(amounts.get(i - 1));
            inst.setPaidCents(0);
            inst.setDueDate(dates.get(i - 1));
            inst.setStatus(InstallmentStatus.OPEN);
            plan.getInstallments().add(inst);
        }

        InstallmentPlan saved = planRepository.save(plan);
        return toPublicPlanResponse(saved);
    }

    @Transactional
    public InstallmentItemResponse submitPublicReceipt(String token, Long installmentId, String receiptUrl) {
        Installment inst = installmentRepository.findByIdWithPlanAndUser(installmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Parcela não encontrada."));
        InstallmentPlan plan = inst.getPlan();
        if (plan.getPublicToken() == null || !plan.getPublicToken().equals(token)) {
            throw new BusinessException("Link inválido para esta parcela.", HttpStatus.FORBIDDEN);
        }
        if (plan.getSetupStatus() != InstallmentPlanSetupStatus.ACTIVE) {
            throw new BusinessException("Confirme as datas do parcelamento antes de enviar comprovantes.", HttpStatus.BAD_REQUEST);
        }
        if (inst.getStatus() == InstallmentStatus.PAID) {
            throw new BusinessException("Esta parcela já foi quitada.", HttpStatus.BAD_REQUEST);
        }

        inst.setReceiptUrl(receiptUrl);
        inst.setReceiptSubmittedAt(Instant.now());
        inst.setStatus(InstallmentStatus.SUBMITTED);
        inst.setReviewNotes(null);
        return toInstallmentItemResponse(installmentRepository.save(inst), LocalDate.now());
    }

    @Transactional(readOnly = true)
    public boolean canAccessReceiptByPublicToken(String token, String filename) {
        if (token == null || token.isBlank()) return false;
        String url = "/api/finance/receipts/" + filename;
        return installmentRepository.findByReceiptUrl(url)
                .map(i -> token.equals(i.getPlan().getPublicToken()))
                .orElse(false);
    }

    @Transactional(readOnly = true)
    public List<InstallmentPlanResponse> listMyInstallmentPlans(Long userId) {
        return planRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toPlanResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ReceivablesOverviewResponse getReceivablesOverview() {
        List<Installment> all = installmentRepository.findAllWithPlanAndUser();
        LocalDate today = LocalDate.now();

        int openTotal = 0;
        int current = 0;
        int o1To15 = 0;
        int o16To30 = 0;
        int o31Plus = 0;
        long pendingReview = 0;

        List<InstallmentItemResponse> items = new ArrayList<>();
        for (Installment i : all) {
            InstallmentItemResponse dto = toInstallmentItemResponse(i, today);
            items.add(dto);
            if (i.getStatus() == InstallmentStatus.SUBMITTED) {
                pendingReview++;
            }
            if (i.getStatus() != InstallmentStatus.PAID) {
                int rem = dto.remainingCents();
                openTotal += rem;
                if (!dto.overdue()) {
                    current += rem;
                } else if (dto.daysOverdue() <= 15) {
                    o1To15 += rem;
                } else if (dto.daysOverdue() <= 30) {
                    o16To30 += rem;
                } else {
                    o31Plus += rem;
                }
            }
        }

        return new ReceivablesOverviewResponse(
                openTotal, current, o1To15, o16To30, o31Plus, pendingReview, items
        );
    }

    @Transactional
    public InstallmentItemResponse submitReceipt(Long userId, Long installmentId, String receiptUrl) {
        Installment inst = installmentRepository.findByIdWithPlanAndUser(installmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Parcela não encontrada."));
        if (inst.getPlan().getUser() == null || !inst.getPlan().getUser().getId().equals(userId)) {
            throw new BusinessException("Você não pode enviar comprovante para parcela de outro aluno.", HttpStatus.FORBIDDEN);
        }
        if (inst.getStatus() == InstallmentStatus.PAID) {
            throw new BusinessException("Esta parcela já foi quitada.", HttpStatus.BAD_REQUEST);
        }

        // Nunca dá baixa automática: apenas entra na fila de conferência manual da Tesouraria
        inst.setReceiptUrl(receiptUrl);
        inst.setReceiptSubmittedAt(Instant.now());
        inst.setStatus(InstallmentStatus.SUBMITTED);
        inst.setReviewNotes(null);
        return toInstallmentItemResponse(installmentRepository.save(inst), LocalDate.now());
    }

    @Transactional
    public InstallmentItemResponse reviewReceipt(AuthenticatedUser actor, Long installmentId, ReviewInstallmentRequest req) {
        Installment inst = installmentRepository.findByIdWithPlanAndUser(installmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Parcela não encontrada."));
        User reviewer = userRepository.findById(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Diretor não encontrado."));

        inst.setReviewedBy(reviewer);
        inst.setReviewedAt(Instant.now());
        inst.setReviewNotes(trimOrNull(req.notes()));

        if (Boolean.TRUE.equals(req.approve())) {
            int remaining = Math.max(0, inst.getAmountCents() - inst.getPaidCents());
            int paidNow = (req.paidCents() != null && req.paidCents() > 0) ? Math.min(req.paidCents(), remaining) : remaining;
            if (paidNow <= 0) {
                throw new BusinessException("Parcela já está quitada.", HttpStatus.BAD_REQUEST);
            }
            inst.setPaidCents(inst.getPaidCents() + paidNow);
            inst.setStatus(inst.getPaidCents() >= inst.getAmountCents() ? InstallmentStatus.PAID : InstallmentStatus.PARTIAL);

            recordCashIncome(
                    CostCenter.ASSOCIACAO,
                    PaymentMethod.PIX,
                    paidNow,
                    0,
                    "Parcela " + inst.getInstallmentNumber() + "/" + inst.getPlan().getInstallmentsCount()
                            + " — " + inst.getPlan().getTitle() + " (" + inst.getPlan().resolvePayerName() + ")",
                    "PARC-" + inst.getId(),
                    null,
                    reviewer
            );

            auditLogService.record(
                    actor,
                    "RECEIPT_APPROVED",
                    "Installment",
                    String.valueOf(inst.getId()),
                    "Comprovante Pix aprovado para " + inst.getPlan().resolvePayerName()
                            + " (R$ " + formatCents(paidNow) + ") — " + inst.getPlan().getTitle()
            );
        } else {
            inst.setStatus(InstallmentStatus.REJECTED);
            auditLogService.record(
                    actor,
                    "RECEIPT_REJECTED",
                    "Installment",
                    String.valueOf(inst.getId()),
                    "Comprovante Pix recusado para " + inst.getPlan().resolvePayerName()
                            + (req.notes() != null ? " — Motivo: " + req.notes() : "")
            );
        }

        return toInstallmentItemResponse(installmentRepository.save(inst), LocalDate.now());
    }

    @Transactional
    public InstallmentItemResponse manualPayInstallment(AuthenticatedUser actor, Long installmentId, ManualPayInstallmentRequest req) {
        Installment inst = installmentRepository.findByIdWithPlanAndUser(installmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Parcela não encontrada."));
        User operator = userRepository.findById(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Diretor não encontrado."));

        int remaining = Math.max(0, inst.getAmountCents() - inst.getPaidCents());
        if (remaining <= 0) {
            throw new BusinessException("Parcela já quitada.", HttpStatus.BAD_REQUEST);
        }
        int pay = Math.min(req.paidCents(), remaining);
        inst.setPaidCents(inst.getPaidCents() + pay);
        inst.setStatus(inst.getPaidCents() >= inst.getAmountCents() ? InstallmentStatus.PAID : InstallmentStatus.PARTIAL);
        inst.setReviewedBy(operator);
        inst.setReviewedAt(Instant.now());
        if (req.notes() != null && !req.notes().isBlank()) {
            inst.setReviewNotes(req.notes().trim());
        }

        recordCashIncome(
                CostCenter.ASSOCIACAO,
                req.paymentMethod(),
                pay,
                0,
                "Baixa manual Parcela " + inst.getInstallmentNumber() + "/" + inst.getPlan().getInstallmentsCount()
                        + " — " + inst.getPlan().getTitle() + " (" + inst.getPlan().resolvePayerName() + ")",
                "BAIXA-" + inst.getId(),
                null,
                operator
        );

        auditLogService.record(
                actor,
                "INSTALLMENT_MANUAL_PAYMENT",
                "Installment",
                String.valueOf(inst.getId()),
                "Baixa manual de R$ " + formatCents(pay) + " (" + req.paymentMethod() + ") para " + inst.getPlan().resolvePayerName()
        );
        return toInstallmentItemResponse(installmentRepository.save(inst), LocalDate.now());
    }

    @Transactional(readOnly = true)
    public boolean canAccessReceipt(AuthenticatedUser actor, String filename) {
        if (actor == null) return false;
        User user = userRepository.findById(actor.id()).orElse(null);
        if (user == null) return false;
        if (boardAccessService.resolvePermissions(user).contains(BoardPermission.FINANCE)) {
            return true;
        }
        String url = "/api/finance/receipts/" + filename;
        return installmentRepository.findByReceiptUrl(url)
                .map(i -> i.getPlan().getUser() != null && i.getPlan().getUser().getId().equals(actor.id()))
                .orElse(false);
    }

    // ==================== PDV PRESENCIAL E TURNOS DE CAIXA ====================

    @Transactional
    public PosShiftResponse openPosShift(AuthenticatedUser actor, OpenPosShiftRequest req) {
        if (shiftRepository.findFirstByStatusOrderByOpenedAtDesc(PosShiftStatus.OPEN).isPresent()) {
            throw new BusinessException("Já existe um turno de caixa aberto. Feche o turno atual antes de abrir outro.", HttpStatus.CONFLICT);
        }
        User operator = userRepository.findById(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Operador não encontrado."));

        PosShift shift = new PosShift();
        shift.setOperator(operator);
        shift.setStatus(PosShiftStatus.OPEN);
        shift.setOpeningFloatCents(req.openingFloatCents());
        shift.setExpectedCashCents(req.openingFloatCents());
        shift.setNotes(trimOrNull(req.notes()));

        PosShift saved = shiftRepository.save(shift);
        auditLogService.record(
                actor,
                "POS_SHIFT_OPENED",
                "PosShift",
                String.valueOf(saved.getId()),
                "Turno de caixa #" + saved.getId() + " aberto com fundo de troco R$ " + formatCents(saved.getOpeningFloatCents())
        );
        return toPosShiftResponse(saved);
    }

    @Transactional
    public PosShiftResponse closePosShift(AuthenticatedUser actor, Long shiftId, ClosePosShiftRequest req) {
        PosShift shift = shiftRepository.findById(shiftId)
                .orElseThrow(() -> new ResourceNotFoundException("Turno de caixa não encontrado."));
        if (shift.getStatus() == PosShiftStatus.CLOSED) {
            throw new BusinessException("Este turno já está fechado.", HttpStatus.BAD_REQUEST);
        }
        shift.setStatus(PosShiftStatus.CLOSED);
        shift.setCountedCashCents(req.countedCashCents());
        shift.setClosedAt(Instant.now());
        if (req.notes() != null && !req.notes().isBlank()) {
            shift.setNotes(req.notes().trim());
        }
        PosShift saved = shiftRepository.save(shift);
        int diff = saved.getCountedCashCents() - saved.getExpectedCashCents();
        auditLogService.record(
                actor,
                "POS_SHIFT_CLOSED",
                "PosShift",
                String.valueOf(saved.getId()),
                "Turno #" + saved.getId() + " fechado. Esperado R$ " + formatCents(saved.getExpectedCashCents())
                        + " | Contado R$ " + formatCents(saved.getCountedCashCents())
                        + " | Diferença R$ " + formatCents(diff)
        );
        return toPosShiftResponse(saved);
    }

    @Transactional
    public PosSaleResponse registerPosSale(AuthenticatedUser actor, CreatePosSaleRequest req) {
        PosShift shift = shiftRepository.findFirstByStatusOrderByOpenedAtDesc(PosShiftStatus.OPEN)
                .orElseThrow(() -> new BusinessException("Abra um turno de caixa antes de registrar vendas no PDV.", HttpStatus.BAD_REQUEST));
        User operator = userRepository.findById(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Operador não encontrado."));

        int gross = 0;
        List<String> summaryParts = new ArrayList<>();

        for (PosSaleItemRequest item : req.items()) {
            ProductVariant variant = variantRepository.findByIdForUpdate(item.variantId())
                    .orElseThrow(() -> new ResourceNotFoundException("Variação de produto não encontrada."));
            int available = variant.getStockTotal() - variant.getStockReserved();
            if (available < item.quantity()) {
                throw new BusinessException(
                        "Estoque insuficiente para " + variant.getProduct().getName() + " (" + variant.getLabel() + "). Disponível: " + available,
                        HttpStatus.CONFLICT
                );
            }
            // Desconta diretamente do mesmo estoque da loja online
            variant.setStockTotal(variant.getStockTotal() - item.quantity());
            variantRepository.save(variant);

            int unitPrice = Boolean.TRUE.equals(item.memberPrice())
                    ? variant.getMemberPriceCents()
                    : variant.getPriceCents();
            gross += unitPrice * item.quantity();
            summaryParts.add(item.quantity() + "x " + variant.getProduct().getName() + " (" + variant.getLabel() + ")");
        }

        int fee = req.feeCents() != null ? req.feeCents() : 0;
        if (fee > gross) {
            throw new BusinessException("A taxa da maquininha não pode ser maior que o valor da venda.", HttpStatus.BAD_REQUEST);
        }
        int net = gross - fee;

        PosSale sale = new PosSale();
        sale.setShift(shift);
        sale.setOperator(operator);
        sale.setBuyerName(trimOrNull(req.buyerName()));
        sale.setPaymentMethod(req.paymentMethod());
        sale.setGrossCents(gross);
        sale.setFeeCents(fee);
        sale.setNetCents(net);
        sale.setItemsSummary(String.join(", ", summaryParts));
        PosSale saved = saleRepository.save(sale);

        if (req.paymentMethod() == PaymentMethod.CASH) {
            shift.setExpectedCashCents(shift.getExpectedCashCents() + gross);
            shiftRepository.save(shift);
        }

        CostCenter center = req.costCenter() != null ? req.costCenter() : CostCenter.LOJINHA;
        recordCashIncome(
                center,
                req.paymentMethod(),
                gross,
                fee,
                "PDV Presencial: " + saved.getItemsSummary() + (saved.getBuyerName() != null ? " — " + saved.getBuyerName() : ""),
                "PDV-" + saved.getId(),
                shift,
                operator
        );

        auditLogService.record(
                actor,
                "POS_SALE_REGISTERED",
                "PosSale",
                String.valueOf(saved.getId()),
                "Venda PDV #" + saved.getId() + " (" + req.paymentMethod() + ") R$ " + formatCents(gross) + " — " + saved.getItemsSummary()
        );
        return toPosSaleResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<PosShiftResponse> listPosShifts() {
        return shiftRepository.findAllByOrderByOpenedAtDesc().stream()
                .map(this::toPosShiftResponse)
                .toList();
    }

    // ==================== HELPERS ====================

    private void recordCashIncome(
            CostCenter center,
            PaymentMethod method,
            int grossCents,
            int feeCents,
            String description,
            String ref,
            PosShift shift,
            User actor
    ) {
        CashEntry entry = new CashEntry();
        entry.setEntryType(CashEntryType.INCOME);
        entry.setCostCenter(center);
        entry.setPaymentMethod(method);
        entry.setGrossCents(grossCents);
        entry.setFeeCents(feeCents);
        entry.setNetCents(Math.max(0, grossCents - feeCents));
        entry.setDescription(description);
        entry.setEntryDate(LocalDate.now());
        entry.setReferenceCode(ref);
        entry.setShift(shift);
        entry.setCreatedBy(actor);
        cashEntryRepository.save(entry);
    }

    private CashEntryResponse toCashEntryResponse(CashEntry e) {
        return new CashEntryResponse(
                e.getId(),
                e.getEntryType(),
                e.getCostCenter(),
                e.getPaymentMethod(),
                e.getGrossCents(),
                e.getFeeCents(),
                e.getNetCents(),
                e.getDescription(),
                e.getEntryDate(),
                e.getReferenceCode(),
                e.getCreatedBy() != null ? e.getCreatedBy().getName() : "Sistema",
                e.getCreatedAt()
        );
    }

    private InstallmentPlanResponse toPlanResponse(InstallmentPlan p) {
        LocalDate today = LocalDate.now();
        return new InstallmentPlanResponse(
                p.getId(),
                p.getUser() != null ? p.getUser().getId() : null,
                p.resolvePayerName(),
                p.resolvePayerEmail(),
                p.resolvePayerPhone(),
                p.getPublicToken(),
                p.getSetupStatus(),
                p.getMaxDueDate(),
                p.getTitle(),
                p.getDescription(),
                p.getTotalCents(),
                p.getInstallmentsCount(),
                p.getCreatedAt(),
                p.getInstallments().stream().map(i -> toInstallmentItemResponse(i, today)).toList()
        );
    }

    private PublicInstallmentPlanResponse toPublicPlanResponse(InstallmentPlan p) {
        LocalDate today = LocalDate.now();
        return new PublicInstallmentPlanResponse(
                p.getPublicToken(),
                p.getSetupStatus(),
                p.getTitle(),
                p.getDescription(),
                p.getTotalCents(),
                p.getInstallmentsCount(),
                p.getMaxDueDate(),
                p.getSetupStatus() == InstallmentPlanSetupStatus.ACTIVE ? p.resolvePayerName() : null,
                p.getSetupStatus() == InstallmentPlanSetupStatus.ACTIVE ? p.resolvePayerPhone() : null,
                splitAmountsCents(p.getTotalCents(), p.getInstallmentsCount()),
                p.getInstallments().stream().map(i -> toInstallmentItemResponse(i, today)).toList()
        );
    }

    private List<Integer> splitAmountsCents(int totalCents, int count) {
        int baseAmount = totalCents / count;
        int remainder = totalCents % count;
        List<Integer> list = new ArrayList<>(count);
        for (int i = 1; i <= count; i++) {
            list.add(i == 1 ? baseAmount + remainder : baseAmount);
        }
        return list;
    }

    private String generatePublicToken() {
        byte[] bytes = new byte[24];
        new SecureRandom().nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    private InstallmentItemResponse toInstallmentItemResponse(Installment i, LocalDate today) {
        int remaining = Math.max(0, i.getAmountCents() - i.getPaidCents());
        boolean overdue = i.getStatus() != InstallmentStatus.PAID && i.getDueDate().isBefore(today);
        long daysOverdue = overdue ? ChronoUnit.DAYS.between(i.getDueDate(), today) : 0;
        InstallmentPlan plan = i.getPlan();
        return new InstallmentItemResponse(
                i.getId(),
                plan.getId(),
                plan.getTitle(),
                plan.getUser() != null ? plan.getUser().getId() : null,
                plan.resolvePayerName(),
                plan.resolvePayerEmail(),
                plan.resolvePayerPhone(),
                i.getInstallmentNumber(),
                plan.getInstallmentsCount(),
                i.getAmountCents(),
                i.getPaidCents(),
                remaining,
                i.getDueDate(),
                overdue,
                daysOverdue,
                i.getStatus(),
                i.getReceiptUrl(),
                i.getReceiptSubmittedAt(),
                i.getReviewNotes(),
                i.getReviewedBy() != null ? i.getReviewedBy().getName() : null,
                i.getReviewedAt()
        );
    }

    private PosShiftResponse toPosShiftResponse(PosShift shift) {
        List<PosSale> sales = saleRepository.findByShiftIdOrderByCreatedAtDesc(shift.getId());
        int totalGross = sales.stream().mapToInt(PosSale::getGrossCents).sum();
        int totalFees = sales.stream().mapToInt(PosSale::getFeeCents).sum();
        Integer diff = shift.getCountedCashCents() != null
                ? shift.getCountedCashCents() - shift.getExpectedCashCents()
                : null;
        return new PosShiftResponse(
                shift.getId(),
                shift.getOperator().getName(),
                shift.getStatus(),
                shift.getOpeningFloatCents(),
                shift.getExpectedCashCents(),
                shift.getCountedCashCents(),
                diff,
                sales.size(),
                totalGross,
                totalFees,
                shift.getNotes(),
                shift.getOpenedAt(),
                shift.getClosedAt(),
                sales.stream().map(this::toPosSaleResponse).toList()
        );
    }

    private PosSaleResponse toPosSaleResponse(PosSale s) {
        return new PosSaleResponse(
                s.getId(),
                s.getShift().getId(),
                s.getOperator().getName(),
                s.getBuyerName(),
                s.getPaymentMethod(),
                s.getGrossCents(),
                s.getFeeCents(),
                s.getNetCents(),
                s.getItemsSummary(),
                s.getCreatedAt()
        );
    }

    private String trimOrNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    private String formatCents(int cents) {
        return String.format(java.util.Locale.US, "%.2f", cents / 100.0).replace('.', ',');
    }

    private String csvEscape(String value) {
        String clean = value.replace("\"", "\"\"");
        return "\"" + clean + "\"";
    }
}
