import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileText, Receipt, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatBRL, formatDateTime, getStoredToken } from '../lib/api';
import { InstallmentPlan, InstallmentStatus } from '../types';

const STATUS_BADGE: Record<InstallmentStatus, { label: string; cls: string }> = {
  OPEN: { label: 'Em aberto', cls: 'bg-subtle text-ink-secondary' },
  SUBMITTED: { label: 'Em análise pela Tesouraria', cls: 'bg-status-warning-bg text-status-warning-text' },
  PARTIAL: { label: 'Pago parcialmente', cls: 'bg-status-warning-bg text-status-warning-text' },
  PAID: { label: 'Pago', cls: 'bg-status-success-bg text-status-success-text' },
  REJECTED: { label: 'Comprovante recusado — reenvie', cls: 'bg-status-danger-bg text-status-danger-text' },
};

export function InstallmentsPage() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<InstallmentPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<InstallmentPlan[]>('/api/finance/my-installments');
      setPlans(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) load();
    else setLoading(false);
  }, [user, load]);

  const handleUploadReceipt = async (installmentId: number, file: File) => {
    setUploadingId(installmentId);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await apiFetch(`/api/finance/installments/${installmentId}/receipt`, {
        method: 'POST',
        body: formData,
      });
      setFeedback('Comprovante enviado! A Tesouraria fará a conferência manual e confirmará a baixa.');
      await load();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao enviar comprovante.');
    } finally {
      setUploadingId(null);
    }
  };

  const openReceipt = async (url: string | null) => {
    if (!url) return;
    const token = getStoredToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer');
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <Receipt className="mx-auto h-12 w-12 text-ink-muted" />
        <h1 className="font-heading mt-4 text-3xl font-extrabold uppercase text-ink-primary">
          Minhas Parcelas Pix
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Faça login para consultar seus parcelamentos especiais e enviar comprovantes de Pix.
        </p>
        <Link
          to="/entrar?next=/parcelas"
          className="mt-6 inline-block rounded-lg bg-accent-solid px-6 py-3 text-sm font-bold uppercase text-ink-inverse hover:bg-accent-hover"
        >
          Entrar na minha conta
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-accent-text">
            Tesouraria • Parcelamento Especial Pix
          </span>
          <h1 className="font-heading mt-1 text-4xl font-extrabold uppercase text-ink-primary">
            Minhas Parcelas Pix
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Consulte suas parcelas em aberto e envie o comprovante de Pix (imagem ou PDF). A baixa é confirmada após conferência manual da Tesouraria.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="mt-6 rounded-xl border border-emerald-300 bg-status-success-bg px-4 py-3 text-sm font-semibold text-status-success-text">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="mt-8 h-40 motion-safe:animate-pulse rounded-2xl bg-subtle" />
      ) : plans.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-line-subtle bg-surface p-10 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          <p className="mt-3 text-base font-bold text-ink-primary">
            Você não possui parcelamentos especiais em Pix no momento.
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Quando a Diretoria Financeira cadastrar um parcelamento para você, as parcelas aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="overflow-hidden rounded-2xl border border-line-subtle bg-surface shadow-sm"
            >
              <div className="border-b border-line-subtle bg-canvas px-6 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
                      {plan.title}
                    </h2>
                    {plan.description && (
                      <p className="text-xs text-ink-secondary">{plan.description}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-xs uppercase text-ink-muted">Valor Total</span>
                    <p className="font-heading text-2xl font-extrabold text-ink-primary">
                      {formatBRL(plan.totalCents)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-line-subtle">
                {plan.installments.map((inst) => {
                  const st = STATUS_BADGE[inst.status];
                  const canUpload = inst.status !== 'PAID';
                  return (
                    <div
                      key={inst.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-ink-primary">
                            Parcela {inst.installmentNumber}/{inst.totalInstallments}
                          </span>
                          <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${st.cls}`}>
                            {st.label}
                          </span>
                          {inst.overdue && (
                            <span className="rounded bg-status-danger-bg px-2 py-0.5 text-[11px] font-bold text-status-danger-text">
                              Vencida há {inst.daysOverdue}d
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-ink-secondary">
                          Vencimento: <strong className="font-mono">{inst.dueDate}</strong> • Valor:{' '}
                          <strong>{formatBRL(inst.amountCents)}</strong>
                          {inst.paidCents > 0 && ` • Pago: ${formatBRL(inst.paidCents)}`}
                        </p>
                        {inst.reviewNotes && (
                          <p className="mt-1 text-xs font-medium text-accent-text">
                            Obs. Tesouraria: {inst.reviewNotes}
                          </p>
                        )}
                        {inst.receiptSubmittedAt && (
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            Comprovante enviado em {formatDateTime(inst.receiptSubmittedAt)}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {inst.receiptUrl && (
                          <button
                            type="button"
                            onClick={() => openReceipt(inst.receiptUrl)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line-input bg-surface px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-subtle"
                          >
                            <FileText className="h-3.5 w-3.5 text-accent-text" />
                            Ver Enviado
                          </button>
                        )}
                        {canUpload && (
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700">
                            <Upload className="h-3.5 w-3.5" />
                            {uploadingId === inst.id
                              ? 'Enviando...'
                              : inst.receiptUrl
                                ? 'Reenviar Comprovante'
                                : 'Enviar Comprovante Pix'}
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.webp,.pdf"
                              className="hidden"
                              disabled={uploadingId === inst.id}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadReceipt(inst.id, file);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
