package br.com.metralha.service;

import br.com.metralha.domain.entity.CashEntry;
import br.com.metralha.domain.entity.Installment;
import br.com.metralha.domain.entity.InstallmentPlan;
import br.com.metralha.domain.entity.PosSale;
import br.com.metralha.domain.entity.PosShift;
import br.com.metralha.domain.entity.Product;
import br.com.metralha.domain.entity.ProductVariant;
import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.enums.CostCenter;
import br.com.metralha.domain.enums.InstallmentPlanSetupStatus;
import br.com.metralha.domain.enums.InstallmentStatus;
import br.com.metralha.domain.enums.PaymentMethod;
import br.com.metralha.domain.enums.PosShiftStatus;
import br.com.metralha.domain.enums.UserRole;
import br.com.metralha.dto.FinanceDtos.CompleteInstallmentLinkRequest;
import br.com.metralha.dto.FinanceDtos.CreateInstallmentLinkRequest;
import br.com.metralha.dto.FinanceDtos.CreatePosSaleRequest;
import br.com.metralha.dto.FinanceDtos.InstallmentItemResponse;
import br.com.metralha.dto.FinanceDtos.InstallmentPlanResponse;
import br.com.metralha.dto.FinanceDtos.PosSaleItemRequest;
import br.com.metralha.dto.FinanceDtos.PosSaleResponse;
import br.com.metralha.dto.FinanceDtos.PublicInstallmentPlanResponse;
import br.com.metralha.dto.FinanceDtos.ReviewInstallmentRequest;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.repository.CashEntryRepository;
import br.com.metralha.repository.InstallmentPlanRepository;
import br.com.metralha.repository.InstallmentRepository;
import br.com.metralha.repository.PosSaleRepository;
import br.com.metralha.repository.PosShiftRepository;
import br.com.metralha.repository.ProductVariantRepository;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.security.AuthenticatedUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FinanceServiceTest {

    @Mock private CashEntryRepository cashEntryRepository;
    @Mock private InstallmentPlanRepository planRepository;
    @Mock private InstallmentRepository installmentRepository;
    @Mock private PosShiftRepository shiftRepository;
    @Mock private PosSaleRepository saleRepository;
    @Mock private ProductVariantRepository variantRepository;
    @Mock private UserRepository userRepository;
    @Mock private BoardAccessService boardAccessService;
    @Mock private AuditLogService auditLogService;

    private FinanceService financeService;

    @BeforeEach
    void setUp() {
        financeService = new FinanceService(
                cashEntryRepository, planRepository, installmentRepository,
                shiftRepository, saleRepository, variantRepository,
                userRepository, boardAccessService, auditLogService
        );
    }

    @Test
    void submittingPixReceiptNeverAutoMarksPaidAndRequiresManualReview() {
        User student = new User();
        ReflectionTestUtils.setField(student, "id", 10L);
        student.setName("Aluno Pix");
        student.setEmail("pix@ufmt.br");

        InstallmentPlan plan = new InstallmentPlan();
        ReflectionTestUtils.setField(plan, "id", 5L);
        plan.setUser(student);
        plan.setTitle("Intermed 2026");
        plan.setInstallmentsCount(3);

        Installment inst = new Installment();
        ReflectionTestUtils.setField(inst, "id", 50L);
        inst.setPlan(plan);
        inst.setInstallmentNumber(1);
        inst.setAmountCents(15000);
        inst.setPaidCents(0);
        inst.setDueDate(LocalDate.now().plusDays(5));
        inst.setStatus(InstallmentStatus.OPEN);

        when(installmentRepository.findByIdWithPlanAndUser(50L)).thenReturn(Optional.of(inst));
        when(installmentRepository.save(any(Installment.class))).thenAnswer(inv -> inv.getArgument(0));

        InstallmentItemResponse submitted = financeService.submitReceipt(10L, 50L, "/api/finance/receipts/pix-50.png");
        assertThat(submitted.status()).isEqualTo(InstallmentStatus.SUBMITTED);
        assertThat(submitted.paidCents()).isZero();

        User treasurer = new User();
        ReflectionTestUtils.setField(treasurer, "id", 1L);
        treasurer.setName("Diretor Financeiro");
        when(userRepository.findById(1L)).thenReturn(Optional.of(treasurer));
        when(cashEntryRepository.save(any(CashEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        AuthenticatedUser actor = new AuthenticatedUser(1L, "fin@metralha.br", "Diretor Financeiro", UserRole.ADMIN);
        InstallmentItemResponse approved = financeService.reviewReceipt(actor, 50L, new ReviewInstallmentRequest(true, null, "OK"));

        assertThat(approved.status()).isEqualTo(InstallmentStatus.PAID);
        assertThat(approved.paidCents()).isEqualTo(15000);
        verify(cashEntryRepository).save(any(CashEntry.class));
        verify(auditLogService).record(any(), any(), any(), any(), any());
    }

    @Test
    void posSaleDecrementsStoreStockAndUpdatesShiftExpectedCash() {
        User op = new User();
        ReflectionTestUtils.setField(op, "id", 1L);
        op.setName("Operador PDV");

        PosShift shift = new PosShift();
        ReflectionTestUtils.setField(shift, "id", 3L);
        shift.setOperator(op);
        shift.setStatus(PosShiftStatus.OPEN);
        shift.setOpeningFloatCents(5000);
        shift.setExpectedCashCents(5000);

        Product prod = new Product();
        prod.setName("Caneca Metralha");
        ProductVariant variant = new ProductVariant();
        ReflectionTestUtils.setField(variant, "id", 12L);
        variant.setProduct(prod);
        variant.setLabel("Único");
        variant.setStockTotal(10);
        variant.setStockReserved(0);
        variant.setPriceCents(4500);
        variant.setMemberPriceCents(3500);

        when(shiftRepository.findFirstByStatusOrderByOpenedAtDesc(PosShiftStatus.OPEN)).thenReturn(Optional.of(shift));
        when(userRepository.findById(1L)).thenReturn(Optional.of(op));
        when(variantRepository.findByIdForUpdate(12L)).thenReturn(Optional.of(variant));
        when(saleRepository.save(any(PosSale.class))).thenAnswer(inv -> {
            PosSale s = inv.getArgument(0);
            ReflectionTestUtils.setField(s, "id", 99L);
            return s;
        });

        AuthenticatedUser actor = new AuthenticatedUser(1L, "fin@metralha.br", "Operador PDV", UserRole.ADMIN);
        PosSaleResponse sale = financeService.registerPosSale(
                actor,
                new CreatePosSaleRequest(
                        "João",
                        PaymentMethod.CASH,
                        0,
                        CostCenter.LOJINHA,
                        List.of(new PosSaleItemRequest(12L, 2, false))
                )
        );

        assertThat(sale.grossCents()).isEqualTo(9000);
        assertThat(variant.getStockTotal()).isEqualTo(8);
        assertThat(shift.getExpectedCashCents()).isEqualTo(14000);
        verify(cashEntryRepository).save(any(CashEntry.class));
    }

    @Test
    void selfServiceInstallmentLinkFlowCreatesPlanGeneratesInstallmentsAndBlocksSecondSetup() {
        User director = new User();
        ReflectionTestUtils.setField(director, "id", 1L);
        director.setName("Tesouraria");
        when(userRepository.findById(1L)).thenReturn(Optional.of(director));

        final InstallmentPlan[] stored = new InstallmentPlan[1];
        when(planRepository.save(any(InstallmentPlan.class))).thenAnswer(inv -> {
            InstallmentPlan p = inv.getArgument(0);
            if (p.getId() == null) {
                ReflectionTestUtils.setField(p, "id", 77L);
            }
            stored[0] = p;
            return p;
        });

        AuthenticatedUser actor = new AuthenticatedUser(1L, "fin@metralha.br", "Tesouraria", UserRole.ADMIN);
        LocalDate maxDue = LocalDate.now().plusDays(90);
        InstallmentPlanResponse created = financeService.createInstallmentLink(
                actor,
                new CreateInstallmentLinkRequest("Intermed 2026 — 3x", "Pacote completo", 10000, 3, maxDue)
        );

        assertThat(created.setupStatus()).isEqualTo(InstallmentPlanSetupStatus.PENDING_SETUP);
        assertThat(created.publicToken()).isNotBlank().hasSize(48);
        assertThat(created.installments()).isEmpty();

        String token = created.publicToken();
        when(planRepository.findByPublicTokenForUpdate(token)).thenAnswer(inv -> Optional.of(stored[0]));

        LocalDate d1 = LocalDate.now().plusDays(5);
        LocalDate d2 = LocalDate.now().plusDays(35);
        LocalDate d3 = LocalDate.now().plusDays(65);

        // Datas fora de ordem devem ser rejeitadas
        assertThatThrownBy(() -> financeService.completePublicInstallmentPlan(
                token,
                new CompleteInstallmentLinkRequest("Maria Silva", "65999990000", List.of(d2, d1, d3))
        )).isInstanceOf(BusinessException.class);

        // Preenchimento válido gera 3 parcelas com soma exata de 10000 centavos (3334 + 3333 + 3333)
        PublicInstallmentPlanResponse completed = financeService.completePublicInstallmentPlan(
                token,
                new CompleteInstallmentLinkRequest("Maria Silva", "65999990000", List.of(d1, d2, d3))
        );

        assertThat(completed.setupStatus()).isEqualTo(InstallmentPlanSetupStatus.ACTIVE);
        assertThat(completed.payerName()).isEqualTo("Maria Silva");
        assertThat(completed.installments()).hasSize(3);
        assertThat(completed.installments().stream().mapToInt(InstallmentItemResponse::amountCents).sum()).isEqualTo(10000);
        assertThat(completed.installments().get(0).amountCents()).isEqualTo(3334);
        assertThat(completed.installments().get(0).dueDate()).isEqualTo(d1);

        // Segunda tentativa no mesmo link deve falhar com conflito
        assertThatThrownBy(() -> financeService.completePublicInstallmentPlan(
                token,
                new CompleteInstallmentLinkRequest("Outro Nome", null, List.of(d1, d2, d3))
        )).isInstanceOf(BusinessException.class);
    }
}
