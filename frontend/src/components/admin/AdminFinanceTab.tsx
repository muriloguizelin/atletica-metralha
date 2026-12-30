import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Landmark,
  Link2,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  Store,
  X,
} from 'lucide-react';
import { apiFetch, formatBRL, formatDateTime, getStoredToken, parsePriceToCents } from '../../lib/api';
import {
  AdminUser,
  CashbookSummary,
  CashEntry,
  CashEntryType,
  CostCenter,
  InstallmentItem,
  InstallmentPlan,
  InstallmentStatus,
  PaymentMethod,
  PosShift,
  Product,
  ReceivablesOverview,
} from '../../types';
import { useTableFilter } from '../../hooks/useTableFilter';
import { TableToolbar } from '../ui/TableToolbar';
import { PaginationBar } from '../ui/PaginationBar';

interface Props {
  onNotify: (msg: string) => void;
}

type FinanceSubTab = 'cashbook' | 'receivables' | 'installments' | 'pos';

const COST_CENTER_LABELS: Record<CostCenter, string> = {
  LOJINHA: 'Lojinha',
  EVENTOS: 'Eventos',
  VIAGENS: 'Viagens',
  ESPORTES: 'Esportes',
  BATERIA: 'Bateria',
  ASSOCIACAO: 'Associação',
  ADMINISTRATIVO: 'Administrativo',
};

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  PIX: 'Pix',
  CASH: 'Dinheiro',
  CARD_DEBIT: 'Débito',
  CARD_CREDIT: 'Crédito',
  TRANSFER: 'Transferência',
};

const INST_STATUS: Record<InstallmentStatus, { label: string; badge: string }> = {
  OPEN: { label: 'Em aberto', badge: 'bg-subtle text-ink-secondary' },
  SUBMITTED: { label: 'Comprovante enviado', badge: 'bg-status-warning-bg text-status-warning-text' },
  PARTIAL: { label: 'Parcial', badge: 'bg-status-warning-bg text-status-warning-text' },
  PAID: { label: 'Pago', badge: 'bg-status-success-bg text-status-success-text' },
  REJECTED: { label: 'Recusado', badge: 'bg-status-danger-bg text-status-danger-text' },
};

export function AdminFinanceTab({ onNotify }: Props) {
  const [subTab, setSubTab] = useState<FinanceSubTab>('cashbook');
  const [cashbook, setCashbook] = useState<CashbookSummary | null>(null);
  const [receivables, setReceivables] = useState<ReceivablesOverview | null>(null);
  const [installmentPlans, setInstallmentPlans] = useState<InstallmentPlan[]>([]);
  const [shifts, setShifts] = useState<PosShift[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros e novo lançamento Livro-Caixa
  const [filterCenter, setFilterCenter] = useState<CostCenter | ''>('');
  const [entryType, setEntryType] = useState<CashEntryType>('INCOME');
  const [costCenter, setCostCenter] = useState<CostCenter>('LOJINHA');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('PIX');
  const [grossReais, setGrossReais] = useState('');
  const [feeReais, setFeeReais] = useState('0.00');
  const [description, setDescription] = useState('');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [savingEntry, setSavingEntry] = useState(false);
  const [showNewEntryModal, setShowNewEntryModal] = useState(false);

  // Novo parcelamento Pix (link auto-preenchível ou direto para aluno logado)
  const [planMode, setPlanMode] = useState<'link' | 'direct'>('link');
  const [planUserId, setPlanUserId] = useState('');
  const [planTitle, setPlanTitle] = useState('');
  const [planDescription, setPlanDescription] = useState('');
  const [planTotalReais, setPlanTotalReais] = useState('');
  const [planCount, setPlanCount] = useState('3');
  const [planFirstDue, setPlanFirstDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [planMaxDue, setPlanMaxDue] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [lastCreatedLink, setLastCreatedLink] = useState<InstallmentPlan | null>(null);

  // Baixa parcial/manual
  const [payingInst, setPayingInst] = useState<InstallmentItem | null>(null);
  const [payReais, setPayReais] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('PIX');

  // PDV e Turnos
  const [openingFloatReais, setOpeningFloatReais] = useState('50.00');
  const [countedCashReais, setCountedCashReais] = useState('');
  const [posBuyerName, setPosBuyerName] = useState('');
  const [posMethod, setPosMethod] = useState<PaymentMethod>('PIX');
  const [posFeeReais, setPosFeeReais] = useState('0.00');
  const [posMemberPrice, setPosMemberPrice] = useState(false);
  const [posVariantId, setPosVariantId] = useState('');
  const [posQty, setPosQty] = useState('1');
  const [posCart, setPosCart] = useState<
    { variantId: number; label: string; unitPriceCents: number; quantity: number }[]
  >([]);
  const [savingPos, setSavingPos] = useState(false);

  const cashbookTable = useTableFilter<CashEntry>({
    items: cashbook?.entries || [],
    getSearchValues: (e) => [
      e.description,
      e.referenceCode,
      e.createdByName,
      COST_CENTER_LABELS[e.costCenter],
      PAYMENT_LABELS[e.paymentMethod],
      e.entryDate,
    ],
    filterPredicate: (e, f) => {
      if (f === 'INCOME') return e.entryType === 'INCOME';
      if (f === 'EXPENSE') return e.entryType === 'EXPENSE';
      return true;
    },
    initialPageSize: 10,
  });

  const receivablesTable = useTableFilter<InstallmentItem>({
    items: receivables?.installments || [],
    getSearchValues: (i) => [
      i.userName,
      i.userEmail,
      i.userPhone,
      i.planTitle,
      i.dueDate,
      INST_STATUS[i.status].label,
    ],
    filterPredicate: (i, f) => {
      if (f === 'OPEN') return i.status !== 'PAID';
      if (f === 'OVERDUE') return i.overdue;
      if (f === 'SUBMITTED') return i.status === 'SUBMITTED';
      if (f === 'PAID') return i.status === 'PAID';
      return true;
    },
    initialPageSize: 10,
  });

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const qs = filterCenter ? `?costCenter=${filterCenter}` : '';
      const [cb, rec, plans, sh] = await Promise.all([
        apiFetch<CashbookSummary>(`/api/admin/finance/cashbook${qs}`),
        apiFetch<ReceivablesOverview>('/api/admin/finance/receivables'),
        apiFetch<InstallmentPlan[]>('/api/admin/finance/installment-plans'),
        apiFetch<PosShift[]>('/api/admin/finance/pos/shifts'),
      ]);
      setCashbook(cb);
      setReceivables(rec);
      setInstallmentPlans(plans);
      setShifts(sh);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao carregar módulo financeiro.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [filterCenter, onNotify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    // Carrega usuários e catálogo (para parcelamento e PDV) silenciosamente
    apiFetch<AdminUser[]>('/api/admin/users').then(setUsers).catch(() => {});
    apiFetch<Product[]>('/api/catalog/products').then(setProducts).catch(() => {});
  }, []);

  const handleCreateCashEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const grossCents = parsePriceToCents(grossReais);
    const feeCents = parsePriceToCents(feeReais);
    if (grossCents <= 0) {
      onNotify('Erro: informe um valor bruto maior que zero.');
      return;
    }
    setSavingEntry(true);
    try {
      await apiFetch('/api/admin/finance/cashbook', {
        method: 'POST',
        body: JSON.stringify({
          entryType,
          costCenter,
          paymentMethod,
          grossCents,
          feeCents,
          description,
          entryDate,
        }),
      });
      setGrossReais('');
      setFeeReais('0.00');
      setDescription('');
      setShowNewEntryModal(false);
      onNotify('Lançamento registrado no Livro-Caixa!');
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao registrar lançamento.');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleExportCsv = async () => {
    const token = getStoredToken();
    const res = await fetch('/api/admin/finance/cashbook/export.csv', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) {
      onNotify('Erro ao exportar CSV do livro-caixa.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'livro-caixa-metralha.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const buildPublicLink = (token: string | null) =>
    token ? `${window.location.origin}/parcelamento/${token}` : '';

  const copyInstallmentLink = async (token: string | null) => {
    const url = buildPublicLink(token);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      onNotify('Link de parcelamento copiado!');
    } catch {
      onNotify(`Copie o link: ${url}`);
    }
  };

  const whatsappInstallmentLink = (plan: InstallmentPlan) => {
    const url = buildPublicLink(plan.publicToken);
    const msg =
      plan.setupStatus === 'PENDING_SETUP'
        ? `Oi! Seu parcelamento "${plan.title}" em ${plan.installmentsCount}x (${formatBRL(plan.totalCents)}) está liberado. Preencha seu nome completo e escolha as datas aqui: ${url}`
        : `Oi, ${plan.userName.split(' ')[0]}! Acompanhe suas parcelas de "${plan.title}" e envie os comprovantes Pix por aqui: ${url}`;
    const digits = (plan.userPhone || '').replace(/\D/g, '');
    const phone = digits.length >= 10 ? (digits.startsWith('55') ? digits : `55${digits}`) : '';
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalCents = parsePriceToCents(planTotalReais);
    if (totalCents < 100) {
      onNotify('Erro: informe o valor total (mínimo R$ 1,00).');
      return;
    }
    if (planMode === 'direct' && !planUserId) {
      onNotify('Erro: selecione o aluno.');
      return;
    }
    setSavingPlan(true);
    try {
      if (planMode === 'link') {
        const created = await apiFetch<InstallmentPlan>('/api/admin/finance/installment-links', {
          method: 'POST',
          body: JSON.stringify({
            title: planTitle,
            description: planDescription || null,
            totalCents,
            installmentsCount: Number(planCount),
            maxDueDate: planMaxDue || null,
          }),
        });
        setLastCreatedLink(created);
        setPlanTitle('');
        setPlanDescription('');
        setPlanTotalReais('');
        setPlanMaxDue('');
        onNotify('Link de parcelamento gerado! Envie para a pessoa preencher o nome e escolher as datas.');
      } else {
        await apiFetch('/api/admin/finance/installments', {
          method: 'POST',
          body: JSON.stringify({
            userId: Number(planUserId),
            title: planTitle,
            description: planDescription || null,
            totalCents,
            installmentsCount: Number(planCount),
            firstDueDate: planFirstDue,
          }),
        });
        setPlanTitle('');
        setPlanDescription('');
        setPlanTotalReais('');
        onNotify('Parcelamento especial em Pix criado! O aluno já pode enviar os comprovantes em /parcelas.');
      }
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao criar parcelamento.');
    } finally {
      setSavingPlan(false);
    }
  };

  const openPrivateReceipt = async (url: string | null) => {
    if (!url) return;
    const token = getStoredToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) {
      onNotify('Erro: não foi possível abrir o comprovante.');
      return;
    }
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
  };

  const handleReviewReceipt = async (inst: InstallmentItem, approve: boolean) => {
    const notes = approve
      ? 'Comprovante conferido pela Tesouraria.'
      : window.prompt('Motivo da recusa do comprovante (será exibido ao aluno):') || 'Comprovante ilegível ou divergente.';
    try {
      await apiFetch(`/api/admin/finance/installments/${inst.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ approve, notes }),
      });
      onNotify(
        approve
          ? `Comprovante de ${inst.userName} aprovado e lançado no caixa!`
          : `Comprovante de ${inst.userName} recusado.`
      );
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao conferir comprovante.');
    }
  };

  const handleManualPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInst) return;
    const paidCents = parsePriceToCents(payReais);
    if (paidCents <= 0) return;
    try {
      await apiFetch(`/api/admin/finance/installments/${payingInst.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({
          paidCents,
          paymentMethod: payMethod,
          notes: 'Baixa registrada no painel financeiro.',
        }),
      });
      setPayingInst(null);
      setPayReais('');
      onNotify('Baixa registrada e lançada no Livro-Caixa!');
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao registrar baixa.');
    }
  };

  const openShift = shifts.find((s) => s.status === 'OPEN') || null;

  const handleOpenShift = async () => {
    try {
      await apiFetch('/api/admin/finance/pos/shifts/open', {
        method: 'POST',
        body: JSON.stringify({
          openingFloatCents: parsePriceToCents(openingFloatReais),
          notes: 'Abertura de turno presencial',
        }),
      });
      onNotify('Turno de caixa PDV aberto!');
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao abrir turno.');
    }
  };

  const handleCloseShift = async () => {
    if (!openShift) return;
    const counted = parsePriceToCents(countedCashReais);
    try {
      await apiFetch(`/api/admin/finance/pos/shifts/${openShift.id}/close`, {
        method: 'POST',
        body: JSON.stringify({
          countedCashCents: counted,
          notes: 'Fechamento de turno com conferência de caixa',
        }),
      });
      setCountedCashReais('');
      onNotify(`Turno #${openShift.id} fechado com conferência registrada!`);
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao fechar turno.');
    }
  };

  const allVariants = products.flatMap((p) =>
    p.variants
      .filter((v) => v.active && v.stockAvailable > 0)
      .map((v) => ({
        id: v.id,
        label: `${p.name} — ${v.label} (disp: ${v.stockAvailable})`,
        priceCents: v.priceCents,
        memberPriceCents: v.memberPriceCents,
      }))
  );

  const addPosItem = () => {
    const found = allVariants.find((v) => String(v.id) === posVariantId);
    const qty = Math.max(1, Number(posQty) || 1);
    if (!found) return;
    const unitPriceCents = posMemberPrice ? found.memberPriceCents : found.priceCents;
    setPosCart((prev) => [
      ...prev,
      { variantId: found.id, label: found.label, unitPriceCents, quantity: qty },
    ]);
    setPosQty('1');
  };

  const handleRegisterPosSale = async () => {
    if (posCart.length === 0) {
      onNotify('Erro: adicione pelo menos um item à venda presencial.');
      return;
    }
    setSavingPos(true);
    try {
      await apiFetch('/api/admin/finance/pos/sales', {
        method: 'POST',
        body: JSON.stringify({
          buyerName: posBuyerName,
          paymentMethod: posMethod,
          feeCents: parsePriceToCents(posFeeReais),
          costCenter: 'LOJINHA',
          items: posCart.map((c) => ({
            variantId: c.variantId,
            quantity: c.quantity,
            memberPrice: posMemberPrice,
          })),
        }),
      });
      setPosCart([]);
      setPosBuyerName('');
      setPosFeeReais('0.00');
      onNotify('Venda presencial registrada! Estoque da loja e Livro-Caixa atualizados.');
      await loadAll(true);
      apiFetch<Product[]>('/api/catalog/products').then(setProducts).catch(() => {});
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao registrar venda PDV.');
    } finally {
      setSavingPos(false);
    }
  };

  if (loading && !cashbook) {
    return <div className="mt-6 h-40 motion-safe:animate-pulse rounded-2xl bg-subtle" />;
  }

  const pendingReceipts = (receivables?.installments || []).filter((i) => i.status === 'SUBMITTED');
  const posCartTotal = posCart.reduce((acc, item) => acc + item.unitPriceCents * item.quantity, 0);

  return (
    <div className="space-y-5">
      {/* Navegação enxuta das 4 sub-áreas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full md:hidden">
          <select
            aria-label="Área financeira"
            value={subTab}
            onChange={(e) => setSubTab(e.target.value as FinanceSubTab)}
            className="w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm font-bold text-ink-primary"
          >
            <option value="cashbook">Livro-Caixa</option>
            <option value="receivables">
              A Receber ({receivables?.installments.filter((i) => i.status !== 'PAID').length || 0})
            </option>
            <option value="installments">
              Parcelas Pix ({pendingReceipts.length} p/ conferir)
            </option>
            <option value="pos">PDV & Turnos ({openShift ? 'Aberto' : 'Fechado'})</option>
          </select>
        </div>

        <div className="hidden flex-wrap gap-1.5 md:flex">
          {(
            [
              { id: 'cashbook', label: 'Livro-Caixa' },
              {
                id: 'receivables',
                label: `A Receber (${receivables?.installments.filter((i) => i.status !== 'PAID').length || 0})`,
              },
              {
                id: 'installments',
                label: `Parcelas Pix${pendingReceipts.length ? ` (${pendingReceipts.length})` : ''}`,
              },
              {
                id: 'pos',
                label: `PDV (${openShift ? 'Aberto' : 'Fechado'})`,
              },
            ] as const
          ).map((item) => {
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-accent-solid text-ink-inverse'
                    : 'border border-line-subtle bg-surface text-ink-secondary hover:bg-subtle hover:text-ink-primary'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab === 'cashbook' && (
            <button
              type="button"
              onClick={() => setShowNewEntryModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Novo lançamento
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-input bg-surface px-3 py-2 text-xs font-bold text-ink-primary hover:bg-subtle"
          >
            <Download className="h-3.5 w-3.5 text-ink-secondary" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-input bg-surface px-3 py-2 text-xs font-bold text-ink-primary hover:bg-subtle"
          >
            <Printer className="h-3.5 w-3.5 text-ink-secondary" />
            Imprimir
          </button>
        </div>
      </div>

      {/* 1. LIVRO-CAIXA (limpo: 3 KPIs + filtro centro de custo compacto + tabela direto) */}
      {subTab === 'cashbook' && cashbook && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-line-subtle bg-surface p-4">
              <p className="text-xs font-semibold text-ink-muted">Saldo em caixa</p>
              <p className="font-heading mt-1 text-xl font-extrabold tabular-nums text-ink-primary sm:text-3xl">
                {formatBRL(cashbook.balanceCents)}
              </p>
              {cashbook.totalFeesCents > 0 && (
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Taxas: {formatBRL(cashbook.totalFeesCents)}
                </p>
              )}
            </div>
            <div className="rounded-xl border border-line-subtle bg-surface p-4">
              <p className="text-xs font-semibold text-ink-muted">Entradas</p>
              <p className="font-heading mt-1 text-xl font-extrabold tabular-nums text-status-success-text sm:text-3xl">
                {formatBRL(cashbook.totalIncomeNetCents)}
              </p>
            </div>
            <div className="rounded-xl border border-line-subtle bg-surface p-4">
              <p className="text-xs font-semibold text-ink-muted">Saídas</p>
              <p className="font-heading mt-1 text-xl font-extrabold tabular-nums text-accent-text sm:text-3xl">
                {formatBRL(cashbook.totalExpenseNetCents)}
              </p>
            </div>
          </div>

          {/* Filtro compacto de centro de custo (substitui parede de 8 chips) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-subtle bg-surface px-4 py-2.5">
            <label className="text-xs font-bold text-ink-secondary" htmlFor="cashbook-center">
              Centro de custo
            </label>
            <select
              id="cashbook-center"
              value={filterCenter}
              onChange={(e) => setFilterCenter(e.target.value as CostCenter | '')}
              className="rounded-lg border border-line-input bg-surface px-3 py-1.5 text-xs font-semibold text-ink-primary"
            >
              <option value="">Todos os centros</option>
              {(Object.keys(COST_CENTER_LABELS) as CostCenter[]).map((cc) => (
                <option key={cc} value={cc}>
                  {COST_CENTER_LABELS[cc]} ({formatBRL(cashbook.balanceByCostCenter[cc] || 0)})
                </option>
              ))}
            </select>
          </div>

          {/* Modal de novo lançamento (saiu do meio da página) */}
          {showNewEntryModal && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
              onClick={() => !savingEntry && setShowNewEntryModal(false)}
            >
              <form
                onSubmit={handleCreateCashEntry}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg rounded-xl border border-line-subtle bg-surface p-5 shadow-elevated"
              >
                <div className="flex items-center justify-between border-b border-line-subtle pb-3">
                  <h3 className="font-heading text-xl font-extrabold text-ink-primary">
                    Novo lançamento no caixa
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowNewEntryModal(false)}
                    aria-label="Fechar"
                    className="rounded-lg p-1 text-ink-muted hover:bg-subtle"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-ink-secondary">Tipo</label>
                    <select
                      value={entryType}
                      onChange={(e) => setEntryType(e.target.value as CashEntryType)}
                      className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                    >
                      <option value="INCOME">Entrada (+)</option>
                      <option value="EXPENSE">Saída (-)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink-secondary">
                      Centro de custo
                    </label>
                    <select
                      value={costCenter}
                      onChange={(e) => setCostCenter(e.target.value as CostCenter)}
                      className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                    >
                      {(Object.keys(COST_CENTER_LABELS) as CostCenter[]).map((cc) => (
                        <option key={cc} value={cc}>
                          {COST_CENTER_LABELS[cc]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink-secondary">Forma</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                    >
                      {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((pm) => (
                        <option key={pm} value={pm}>
                          {PAYMENT_LABELS[pm]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink-secondary">Data</label>
                    <input
                      type="date"
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink-secondary">
                      Valor bruto (R$) *
                    </label>
                    <input
                      required
                      placeholder="150,00"
                      value={grossReais}
                      onChange={(e) => setGrossReais(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink-secondary">Taxa (R$)</label>
                    <input
                      placeholder="0,00"
                      value={feeReais}
                      onChange={(e) => setFeeReais(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-ink-secondary">
                      Descrição *
                    </label>
                    <input
                      required
                      placeholder="Ex: Pagamento arbitragem Intermed, venda de canecas..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                    />
                  </div>
                </div>

                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewEntryModal(false)}
                    className="rounded-lg border border-line-input bg-surface px-4 py-2 text-xs font-bold text-ink-secondary"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingEntry}
                    className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {savingEntry ? 'Salvando...' : 'Registrar no caixa'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Busca e Filtro Livro-Caixa */}
          <TableToolbar
            query={cashbookTable.query}
            onQueryChange={cashbookTable.setQuery}
            placeholder="Buscar no livro-caixa por descrição, referência, diretor, centro de custo ou data..."
            totalFiltered={cashbookTable.totalFiltered}
            totalItems={cashbook.entries.length}
            filterValue={cashbookTable.filterValue}
            onFilterChange={cashbookTable.setFilterValue}
            filterOptions={[
              { value: 'ALL', label: 'Todos' },
              { value: 'INCOME', label: 'Entradas (+)' },
              { value: 'EXPENSE', label: 'Saídas (-)' },
            ]}
          />

          {/* Tabela Livro-Caixa */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-surface shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-canvas text-left font-bold uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Centro</th>
                  <th className="px-4 py-3">Descrição</th>
                  <th className="px-4 py-3">Forma</th>
                  <th className="px-4 py-3 text-right">Bruto</th>
                  <th className="px-4 py-3 text-right">Taxa</th>
                  <th className="px-4 py-3 text-right">Líquido</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cashbookTable.paginatedItems.map((e) => (
                  <tr key={e.id} className="hover:bg-canvas/60">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-ink-secondary">
                      {e.entryDate}
                    </td>
                    <td className="px-4 py-3 font-bold text-ink-primary">
                      {COST_CENTER_LABELS[e.costCenter]}
                    </td>
                    <td className="px-4 py-3 text-ink-primary">
                      {e.description}
                      <span className="block text-[11px] text-ink-muted">por {e.createdByName}</span>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{PAYMENT_LABELS[e.paymentMethod]}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      {formatBRL(e.grossCents)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-ink-muted">
                      {formatBRL(e.feeCents)}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums ${
                        e.entryType === 'INCOME' ? 'text-emerald-700' : 'text-accent-text'
                      }`}
                    >
                      {e.entryType === 'INCOME' ? '+' : '-'} {formatBRL(e.netCents)}
                    </td>
                  </tr>
                ))}
                {cashbookTable.paginatedItems.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-ink-muted">
                      Nenhum lançamento encontrado para esta busca.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <PaginationBar
              page={cashbookTable.page}
              totalPages={cashbookTable.totalPages}
              pageSize={cashbookTable.pageSize}
              totalFiltered={cashbookTable.totalFiltered}
              startItem={cashbookTable.startItem}
              endItem={cashbookTable.endItem}
              onPageChange={cashbookTable.setPage}
              onPageSizeChange={cashbookTable.setPageSize}
            />
          </div>
        </div>
      )}

      {/* 2. CONTAS A RECEBER & AGING */}
      {subTab === 'receivables' && receivables && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-surface p-4">
              <p className="text-[11px] font-bold uppercase text-ink-muted">Total em Aberto</p>
              <p className="font-heading mt-1 text-2xl font-extrabold text-ink-primary">
                {formatBRL(receivables.openTotalCents)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-surface p-4">
              <p className="text-[11px] font-bold uppercase text-ink-muted">A Vencer</p>
              <p className="font-heading mt-1 text-2xl font-extrabold text-emerald-700">
                {formatBRL(receivables.currentCents)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-surface p-4">
              <p className="text-[11px] font-bold uppercase text-ink-muted">Vencido 1–15 dias</p>
              <p className="font-heading mt-1 text-2xl font-extrabold text-status-warning-text">
                {formatBRL(receivables.overdue1To15Cents)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-surface p-4">
              <p className="text-[11px] font-bold uppercase text-ink-muted">Vencido 16–30 dias</p>
              <p className="font-heading mt-1 text-2xl font-extrabold text-accent-text">
                {formatBRL(receivables.overdue16To30Cents)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-surface p-4">
              <p className="text-[11px] font-bold uppercase text-ink-muted">Vencido 31+ dias</p>
              <p className="font-heading mt-1 text-2xl font-extrabold text-status-danger-text">
                {formatBRL(receivables.overdue31PlusCents)}
              </p>
            </div>
          </div>

          {payingInst && (
            <form
              onSubmit={handleManualPay}
              className="flex flex-wrap items-end gap-3 rounded-2xl border border-emerald-300 bg-surface p-4 shadow-sm"
            >
              <div className="min-w-[200px] flex-1">
                <p className="text-xs font-bold text-ink-primary">
                  Baixa manual: {payingInst.userName} — {payingInst.planTitle} ({payingInst.installmentNumber}/{payingInst.totalInstallments})
                </p>
                <p className="text-[11px] text-ink-muted">
                  Restante: {formatBRL(payingInst.remainingCents)}
                </p>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                  Valor Pago (R$)
                </label>
                <input
                  required
                  value={payReais}
                  onChange={(e) => setPayReais(e.target.value)}
                  className="mt-1 w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-ink-secondary">Forma</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="mt-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((pm) => (
                    <option key={pm} value={pm}>
                      {PAYMENT_LABELS[pm]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700"
              >
                Confirmar Baixa
              </button>
              <button
                type="button"
                onClick={() => setPayingInst(null)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold uppercase text-slate-600"
              >
                Cancelar
              </button>
            </form>
          )}

          <TableToolbar
            query={receivablesTable.query}
            onQueryChange={receivablesTable.setQuery}
            placeholder="Buscar parcela por aluno, e-mail, WhatsApp, título ou vencimento..."
            totalFiltered={receivablesTable.totalFiltered}
            totalItems={receivables.installments.length}
            filterValue={receivablesTable.filterValue}
            onFilterChange={receivablesTable.setFilterValue}
            filterOptions={[
              { value: 'ALL', label: 'Todas' },
              { value: 'OPEN', label: 'Em Aberto' },
              { value: 'OVERDUE', label: 'Vencidas' },
              { value: 'SUBMITTED', label: 'Comprovante p/ Conferir' },
              { value: 'PAID', label: 'Pagas' },
            ]}
          />

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-surface shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-canvas text-left font-bold uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Aluno</th>
                  <th className="px-4 py-3">Cobrança</th>
                  <th className="px-4 py-3">Vencimento</th>
                  <th className="px-4 py-3 text-right">Valor / Pago</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {receivablesTable.paginatedItems.map((i) => {
                  const st = INST_STATUS[i.status];
                  return (
                    <tr key={i.id} className="hover:bg-canvas/60">
                      <td className="px-4 py-3">
                        <p className="font-bold text-ink-primary">{i.userName}</p>
                        <p className="text-[11px] text-ink-muted">{i.userEmail}</p>
                      </td>
                      <td className="px-4 py-3 text-ink-primary">
                        {i.planTitle}{' '}
                        <span className="font-mono text-ink-muted">
                          ({i.installmentNumber}/{i.totalInstallments})
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="font-mono">{i.dueDate}</span>
                        {i.overdue && (
                          <span className="ml-1.5 rounded bg-status-danger-bg px-1.5 py-0.5 text-[10px] font-bold text-status-danger-text">
                            {i.daysOverdue}d atraso
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                        <span className="font-bold">{formatBRL(i.amountCents)}</span>
                        <span className="block text-[11px] text-emerald-700">
                          Pago: {formatBRL(i.paidCents)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-md px-2 py-0.5 font-bold ${st.badge}`}>{st.label}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {i.status !== 'PAID' && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayingInst(i);
                              setPayReais((i.remainingCents / 100).toFixed(2));
                            }}
                            className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            Baixa Total/Parcial
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {receivablesTable.paginatedItems.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                      Nenhuma parcela encontrada para os filtros aplicados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <PaginationBar
              page={receivablesTable.page}
              totalPages={receivablesTable.totalPages}
              pageSize={receivablesTable.pageSize}
              totalFiltered={receivablesTable.totalFiltered}
              startItem={receivablesTable.startItem}
              endItem={receivablesTable.endItem}
              onPageChange={receivablesTable.setPage}
              onPageSizeChange={receivablesTable.setPageSize}
            />
          </div>
        </div>
      )}

      {/* 3. PARCELAMENTO PIX & CONFERÊNCIA DE COMPROVANTES */}
      {subTab === 'installments' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-heading text-xl font-extrabold uppercase text-ink-primary">
                  Novo Parcelamento Pix
                </h3>
                <p className="text-xs text-ink-muted">
                  Gere um link para a pessoa preencher o próprio nome e escolher as datas, ou cadastre direto para um aluno logado.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPlanMode('link')}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    planMode === 'link'
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-subtle'
                  }`}
                >
                  {planMode === 'link' && <Check className="h-3.5 w-3.5" />}
                  Link para o Aluno Preencher
                </button>
                <button
                  type="button"
                  onClick={() => setPlanMode('direct')}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    planMode === 'direct'
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-subtle'
                  }`}
                >
                  {planMode === 'direct' && <Check className="h-3.5 w-3.5" />}
                  Aluno já Cadastrado
                </button>
              </div>
            </div>

            <form
              onSubmit={handleCreatePlan}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
            >
              {planMode === 'direct' && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase text-ink-secondary">Aluno</label>
                  <select
                    required
                    value={planUserId}
                    onChange={(e) => setPlanUserId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">Selecione o aluno...</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className={planMode === 'link' ? 'sm:col-span-2 lg:col-span-2' : 'sm:col-span-2'}>
                <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                  Título do Parcelamento *
                </label>
                <input
                  required
                  placeholder="Ex.: Pacote Intermed 2026 — 3x Pix"
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                  Total (R$) *
                </label>
                <input
                  required
                  placeholder="450,00"
                  value={planTotalReais}
                  onChange={(e) => setPlanTotalReais(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                  Parcelas *
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  required
                  value={planCount}
                  onChange={(e) => setPlanCount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              {planMode === 'link' ? (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                    Data limite (opcional)
                  </label>
                  <input
                    type="date"
                    value={planMaxDue}
                    onChange={(e) => setPlanMaxDue(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                    1º Vencimento *
                  </label>
                  <input
                    type="date"
                    required
                    value={planFirstDue}
                    onChange={(e) => setPlanFirstDue(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              )}
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                  Observação / Descrição (opcional)
                </label>
                <input
                  placeholder="Ex.: Inclui abadá + ônibus; enviar comprovante a cada vencimento"
                  value={planDescription}
                  onChange={(e) => setPlanDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={savingPlan}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {planMode === 'link' ? <Link2 className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {savingPlan
                    ? 'Gerando...'
                    : planMode === 'link'
                    ? 'Gerar Link de Parcelamento'
                    : 'Criar Parcelamento Pix'}
                </button>
              </div>
            </form>

            {lastCreatedLink?.publicToken && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-status-success-bg p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold uppercase text-status-success-text">
                    Link pronto para enviar • {lastCreatedLink.title} ({lastCreatedLink.installmentsCount}x de{' '}
                    {formatBRL(Math.floor(lastCreatedLink.totalCents / lastCreatedLink.installmentsCount))})
                  </p>
                  <p className="mt-1 truncate font-mono text-xs text-ink-primary">
                    {buildPublicLink(lastCreatedLink.publicToken)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => copyInstallmentLink(lastCreatedLink.publicToken)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copiar link
                  </button>
                  <a
                    href={whatsappInstallmentLink(lastCreatedLink)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-subtle"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                    WhatsApp
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Links de parcelamento criados */}
          {installmentPlans.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm">
              <h3 className="font-heading text-xl font-extrabold uppercase text-ink-primary">
                Planos & Links de Parcelamento ({installmentPlans.length})
              </h3>
              <p className="text-xs text-ink-muted">
                Links pendentes aguardam a pessoa preencher nome e datas; assim que ela confirma, as parcelas já aparecem em Contas a Receber.
              </p>
              <div className="mt-4 space-y-2.5">
                {installmentPlans.slice(0, 15).map((p) => (
                  <div
                    key={p.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                      p.setupStatus === 'PENDING_SETUP'
                        ? 'border-amber-300 bg-canvas'
                        : 'border-line-subtle bg-canvas'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-ink-primary">{p.title}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            p.setupStatus === 'PENDING_SETUP'
                              ? 'bg-status-warning-bg text-status-warning-text'
                              : 'bg-status-success-bg text-status-success-text'
                          }`}
                        >
                          {p.setupStatus === 'PENDING_SETUP' ? 'Aguardando preenchimento' : 'Confirmado'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        <strong>{p.userName}</strong> • {p.installmentsCount}x • Total{' '}
                        <strong>{formatBRL(p.totalCents)}</strong>
                        {p.maxDueDate ? ` • Limite ${p.maxDueDate.split('-').reverse().join('/')}` : ''}
                      </p>
                    </div>
                    {p.publicToken && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyInstallmentLink(p.publicToken)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-ink-primary hover:bg-subtle"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copiar link
                        </button>
                        <a
                          href={whatsappInstallmentLink(p)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-ink-primary hover:bg-subtle"
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                          WhatsApp
                        </a>
                        <a
                          href={`/parcelamento/${p.publicToken}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-ink-primary hover:bg-subtle"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Abrir
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Fila de Conferência Manual */}
          <div className="rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm">
            <h3 className="font-heading text-xl font-extrabold uppercase text-ink-primary">
              Fila de Conferência de Comprovantes Pix ({pendingReceipts.length})
            </h3>
            <p className="text-xs text-ink-muted">
              Baixa nunca é automática. Abra o comprovante, confira no extrato bancário e aprove ou recuse (registrado no log de auditoria).
            </p>
            <div className="mt-4 space-y-3">
              {pendingReceipts.map((i) => (
                <div
                  key={i.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-canvas p-4"
                >
                  <div>
                    <p className="text-sm font-bold text-ink-primary">
                      {i.userName} • {i.planTitle} ({i.installmentNumber}/{i.totalInstallments})
                    </p>
                    <p className="text-xs text-ink-secondary">
                      Valor: <strong>{formatBRL(i.remainingCents)}</strong> • Enviado em{' '}
                      {formatDateTime(i.receiptSubmittedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openPrivateReceipt(i.receiptUrl)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-subtle"
                    >
                      <FileText className="h-3.5 w-3.5 text-accent-text" />
                      Ver Comprovante
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewReceipt(i, true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Aprovar Baixa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewReceipt(i, false)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-accent-text hover:bg-status-danger-bg"
                    >
                      <X className="h-3.5 w-3.5" />
                      Recusar
                    </button>
                  </div>
                </div>
              ))}
              {pendingReceipts.length === 0 && (
                <p className="py-6 text-center text-xs text-ink-muted">
                  Nenhum comprovante Pix aguardando conferência no momento.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. PDV PRESENCIAL & TURNOS DE CAIXA */}
      {subTab === 'pos' && (
        <div className="space-y-6">
          {!openShift ? (
            <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm">
              <div className="min-w-[220px] flex-1">
                <h3 className="font-heading text-xl font-extrabold uppercase text-ink-primary">
                  Nenhum Turno de Caixa Aberto
                </h3>
                <p className="text-xs text-ink-muted">
                  Informe o fundo de troco inicial para abrir um turno e habilitar vendas presenciais.
                </p>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                  Fundo de Troco (R$)
                </label>
                <input
                  value={openingFloatReais}
                  onChange={(e) => setOpeningFloatReais(e.target.value)}
                  className="mt-1 w-32 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={handleOpenShift}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700"
              >
                Abrir Turno de Caixa
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-emerald-300 bg-surface p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <span className="rounded bg-status-success-bg px-2 py-0.5 text-[11px] font-bold text-status-success-text">
                      Turno #{openShift.id} Aberto • {openShift.operatorName}
                    </span>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Dinheiro esperado em gaveta: <strong>{formatBRL(openShift.expectedCashCents)}</strong> • Vendas no turno: <strong>{openShift.salesCount}</strong> ({formatBRL(openShift.totalSalesGrossCents)})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      placeholder="Dinheiro contado (R$)"
                      value={countedCashReais}
                      onChange={(e) => setCountedCashReais(e.target.value)}
                      className="w-40 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleCloseShift}
                      className="rounded-lg bg-accent-solid px-4 py-1.5 text-xs font-bold uppercase text-ink-inverse hover:bg-accent-hover"
                    >
                      Fechar Turno
                    </button>
                  </div>
                </div>

                {/* Venda Rápida PDV */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                      Produto / Variação (mesmo estoque da loja)
                    </label>
                    <select
                      value={posVariantId}
                      onChange={(e) => setPosVariantId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="">Selecione um item...</option>
                      {allVariants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label} — {formatBRL(posMemberPrice ? v.memberPriceCents : v.priceCents)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-ink-secondary">Qtd</label>
                    <input
                      type="number"
                      min={1}
                      value={posQty}
                      onChange={(e) => setPosQty(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-ink-primary">
                      <input
                        type="checkbox"
                        checked={posMemberPrice}
                        onChange={(e) => setPosMemberPrice(e.target.checked)}
                      />
                      Preço Sócio
                    </label>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={addPosItem}
                      className="w-full rounded-lg border border-emerald-600 bg-white px-3 py-2 text-xs font-bold uppercase text-emerald-700 hover:bg-emerald-50"
                    >
                      + Adicionar Item
                    </button>
                  </div>
                </div>

                {posCart.length > 0 && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-canvas p-4">
                    <div className="space-y-1.5 text-xs">
                      {posCart.map((c, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                          <span>
                            {c.quantity}x {c.label}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold">{formatBRL(c.unitPriceCents * c.quantity)}</span>
                            <button
                              type="button"
                              onClick={() => setPosCart((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-accent-text"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 grid gap-3 border-t border-slate-200 pt-3 sm:grid-cols-4">
                      <input
                        placeholder="Comprador (opcional)"
                        value={posBuyerName}
                        onChange={(e) => setPosBuyerName(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <select
                        value={posMethod}
                        onChange={(e) => setPosMethod(e.target.value as PaymentMethod)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                      >
                        <option value="PIX">Pix</option>
                        <option value="CASH">Dinheiro</option>
                        <option value="CARD_DEBIT">Cartão Débito</option>
                        <option value="CARD_CREDIT">Cartão Crédito</option>
                      </select>
                      <input
                        placeholder="Taxa maquininha (R$)"
                        value={posFeeReais}
                        onChange={(e) => setPosFeeReais(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={savingPos}
                        onClick={handleRegisterPosSale}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <CreditCard className="h-4 w-4" />
                        {savingPos ? 'Registrando...' : `Finalizar ${formatBRL(posCartTotal)}`}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Histórico de Turnos */}
          <div className="rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm">
            <h3 className="font-heading text-lg font-extrabold uppercase text-ink-primary">
              Histórico de Turnos de Caixa
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              {shifts.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-canvas p-3"
                >
                  <div>
                    <span className="font-bold text-ink-primary">
                      Turno #{s.id} • {s.operatorName}
                    </span>
                    <span className="ml-2 text-ink-muted">{formatDateTime(s.openedAt)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 tabular-nums">
                    <span>Vendas: <strong>{formatBRL(s.totalSalesGrossCents)}</strong> ({s.salesCount})</span>
                    <span>Esperado: <strong>{formatBRL(s.expectedCashCents)}</strong></span>
                    {s.countedCashCents !== null && (
                      <span>
                        Contado: <strong>{formatBRL(s.countedCashCents)}</strong> (Dif:{' '}
                        <strong className={s.differenceCents === 0 ? 'text-emerald-700' : 'text-accent-text'}>
                          {formatBRL(s.differenceCents || 0)}
                        </strong>
                        )
                      </span>
                    )}
                  </div>
                </div>
              ))}
              {shifts.length === 0 && (
                <p className="text-ink-muted">Nenhum turno registrado ainda.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
