import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Calendar, CheckCircle2, Copy, FileText, Lock, Receipt, Upload } from 'lucide-react';
import { apiFetch, formatBRL, formatDateTime } from '../lib/api';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { InstallmentStatus, PublicInstallmentPlan } from '../types';

const STATUS_BADGE: Record<InstallmentStatus, { label: string; cls: string }> = {
  OPEN: { label: 'Em aberto', cls: 'bg-subtle text-ink-secondary' },
  SUBMITTED: { label: 'Em análise pela Tesouraria', cls: 'bg-status-warning-bg text-status-warning-text' },
  PARTIAL: { label: 'Pago parcialmente', cls: 'bg-status-warning-bg text-status-warning-text' },
  PAID: { label: 'Pago', cls: 'bg-status-success-bg text-status-success-text' },
  REJECTED: { label: 'Comprovante recusado — reenvie', cls: 'bg-status-danger-bg text-status-danger-text' },
};

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addMonthsIso(baseIso: string, months: number, maxIso: string | null): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m - 1) + months, d);
  const res = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  if (maxIso && res > maxIso) return maxIso;
  return res;
}

function formatDateBr(iso: string | null): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function PublicInstallmentPage() {
  const { token } = useParams<{ token: string }>();
  const { settings } = useSiteSettings();
  const [plan, setPlan] = useState<PublicInstallmentPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Formulário de preenchimento (PENDING_SETUP)
  const [payerName, setPayerName] = useState('');
  const [payerPhone, setPayerPhone] = useState('');
  const [dueDates, setDueDates] = useState<string[]>([]);
  const [submittingSetup, setSubmittingSetup] = useState(false);

  // Upload de comprovante (ACTIVE)
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!token) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotFound(false);
    try {
      const data = await apiFetch<PublicInstallmentPlan>(`/api/finance/public/installments/${encodeURIComponent(token)}`);
      setPlan(data);
      if (data.setupStatus === 'PENDING_SETUP') {
        const base = todayIso();
        setDueDates((prev) =>
          prev.length === data.installmentsCount
            ? prev
            : Array.from({ length: data.installmentsCount }, (_, i) =>
                addMonthsIso(base, i, data.maxDueDate)
              )
        );
      }
    } catch {
      setNotFound(true);
      setPlan(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !plan) return;
    setFeedback(null);

    if (payerName.trim().length < 3) {
      setFeedback({ type: 'err', text: 'Informe seu nome completo.' });
      return;
    }
    const today = todayIso();
    for (let i = 0; i < dueDates.length; i++) {
      const d = dueDates[i];
      if (!d) {
        setFeedback({ type: 'err', text: `Escolha a data da parcela ${i + 1}.` });
        return;
      }
      if (d < today) {
        setFeedback({ type: 'err', text: `A data da parcela ${i + 1} não pode ser anterior a hoje.` });
        return;
      }
      if (plan.maxDueDate && d > plan.maxDueDate) {
        setFeedback({
          type: 'err',
          text: `A data da parcela ${i + 1} ultrapassa o prazo limite (${formatDateBr(plan.maxDueDate)}).`,
        });
        return;
      }
      if (i > 0 && d < dueDates[i - 1]) {
        setFeedback({
          type: 'err',
          text: `As datas das parcelas precisam estar em ordem crescente (parcela ${i + 1} está antes da parcela ${i}).`,
        });
        return;
      }
    }

    setSubmittingSetup(true);
    try {
      const updated = await apiFetch<PublicInstallmentPlan>(
        `/api/finance/public/installments/${encodeURIComponent(token)}/setup`,
        {
          method: 'POST',
          body: JSON.stringify({
            payerName: payerName.trim(),
            payerPhone: payerPhone.trim() || null,
            dueDates,
          }),
        }
      );
      setPlan(updated);
      setFeedback({
        type: 'ok',
        text: 'Parcelamento confirmado! Suas parcelas foram geradas e já estão registradas com a Tesouraria.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível confirmar o parcelamento.',
      });
    } finally {
      setSubmittingSetup(false);
    }
  };

  const handleUploadReceipt = async (installmentId: number, file: File) => {
    if (!token) return;
    setUploadingId(installmentId);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await apiFetch(
        `/api/finance/public/installments/${encodeURIComponent(token)}/installments/${installmentId}/receipt`,
        {
          method: 'POST',
          body: formData,
        }
      );
      setFeedback({
        type: 'ok',
        text: 'Comprovante enviado! A Tesouraria fará a conferência e confirmará a baixa.',
      });
      await load();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao enviar comprovante.',
      });
    } finally {
      setUploadingId(null);
    }
  };

  const openReceipt = (receiptUrl: string | null) => {
    if (!receiptUrl || !token) return;
    const filename = receiptUrl.split('/').pop();
    if (!filename) return;
    window.open(
      `/api/finance/public/installments/${encodeURIComponent(token)}/receipts/${encodeURIComponent(filename)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-ink-muted">
        Carregando seu parcelamento...
      </div>
    );
  }

  if (notFound || !plan) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <Receipt className="mx-auto h-12 w-12 text-ink-muted" />
        <h1 className="font-heading mt-4 text-3xl font-extrabold uppercase text-ink-primary">
          Link não encontrado
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Verifique se o endereço está completo ou fale com a Tesouraria da Atlética Metralha.
        </p>
      </div>
    );
  }

  const paidTotal = plan.installments.reduce((acc, i) => acc + i.paidCents, 0);
  const remainingTotal = Math.max(0, plan.totalCents - paidTotal);

  return (
    <div className="bg-canvas pb-16">
      <section className="bg-inverse py-10 text-ink-inverse">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-onDark">
            Tesouraria • Parcelamento Especial Pix
          </p>
          <h1 className="font-heading mt-1 text-3xl font-extrabold uppercase sm:text-4xl">
            {plan.title}
          </h1>
          {plan.description && (
            <p className="mt-2 text-sm text-ink-inverse-muted">{plan.description}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <span className="rounded-lg bg-inverse-elevated px-3 py-1.5 font-bold text-ink-inverse">
              Total: {formatBRL(plan.totalCents)}
            </span>
            <span className="rounded-lg bg-inverse-elevated px-3 py-1.5 font-bold text-gold-onDark">
              {plan.installmentsCount}x parcelado
            </span>
            {plan.maxDueDate && (
              <span className="rounded-lg bg-inverse-elevated px-3 py-1.5 font-medium text-ink-inverse-muted">
                Prazo limite: {formatDateBr(plan.maxDueDate)}
              </span>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {feedback && (
          <div
            className={`mb-6 rounded-xl border px-4 py-3 text-sm font-medium ${
              feedback.type === 'ok'
                ? 'border-emerald-300 bg-status-success-bg text-status-success-text'
                : 'border-red-300 bg-status-danger-bg text-status-danger-text'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {plan.setupStatus === 'PENDING_SETUP' ? (
          <form
            onSubmit={handleSetupSubmit}
            className="space-y-6 rounded-2xl border border-line-subtle bg-surface p-6 shadow-sm"
          >
            <div>
              <h2 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
                Preencha seus dados e escolha as datas
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                A diretoria liberou este parcelamento em <strong>{plan.installmentsCount}x</strong>.
                Informe seu nome completo e as datas em que você fará cada pagamento Pix.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  Nome completo *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={160}
                  placeholder="Digite seu nome completo"
                  value={payerName}
                  onChange={(e) => setPayerName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-line-input bg-white px-3.5 py-2.5 text-sm text-ink-primary focus:border-accent-solid focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  WhatsApp (opcional — para lembretes da Tesouraria)
                </label>
                <input
                  type="tel"
                  maxLength={30}
                  placeholder="(65) 99999-9999"
                  value={payerPhone}
                  onChange={(e) => setPayerPhone(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-line-input bg-white px-3.5 py-2.5 text-sm text-ink-primary focus:border-accent-solid focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-accent-text" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Datas de pagamento ({plan.installmentsCount} parcela{plan.installmentsCount > 1 ? 's' : ''})
                </h3>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Escolha as datas em ordem crescente
                {plan.maxDueDate ? ` até ${formatDateBr(plan.maxDueDate)}` : ''}. Após confirmar, as datas ficam travadas.
              </p>

              <div className="mt-3 space-y-3">
                {plan.suggestedAmountsCents.map((amountCents, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-subtle bg-canvas px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-ink-primary">
                        Parcela {idx + 1} de {plan.installmentsCount}
                      </p>
                      <p className="text-xs font-semibold text-accent-text">
                        {formatBRL(amountCents)}
                      </p>
                    </div>
                    <input
                      type="date"
                      required
                      min={idx > 0 && dueDates[idx - 1] ? dueDates[idx - 1] : todayIso()}
                      max={plan.maxDueDate || undefined}
                      value={dueDates[idx] || ''}
                      onChange={(e) => {
                        const next = [...dueDates];
                        next[idx] = e.target.value;
                        setDueDates(next);
                      }}
                      className="rounded-lg border border-line-input bg-white px-3 py-2 text-sm text-ink-primary"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-4">
              <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                <Lock className="h-3.5 w-3.5" />
                Guarde este mesmo link para acompanhar e enviar os comprovantes.
              </p>
              <button
                type="submit"
                disabled={submittingSetup}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold uppercase text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submittingSetup ? 'Confirmando...' : 'Confirmar Parcelamento'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-line-subtle bg-surface p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase text-ink-muted">Titular do parcelamento</p>
                  <p className="text-lg font-extrabold text-ink-primary">{plan.payerName}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold uppercase text-ink-muted">Saldo em aberto</p>
                  <p className="text-lg font-extrabold text-accent-text">
                    {remainingTotal === 0 ? 'Quitado!' : formatBRL(remainingTotal)}
                  </p>
                </div>
              </div>
              {settings.pix_key && remainingTotal > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-subtle bg-canvas px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase text-ink-muted">
                      Chave Pix da Atlética{settings.pix_recipient ? ` • ${settings.pix_recipient}` : ''}
                    </p>
                    <p className="truncate font-mono text-sm font-bold text-ink-primary">
                      {settings.pix_key}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(settings.pix_key || '');
                        setFeedback({ type: 'ok', text: 'Chave Pix copiada!' });
                      } catch {
                        setFeedback({ type: 'ok', text: `Chave Pix: ${settings.pix_key}` });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line-input bg-surface px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-subtle"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copiar chave
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-3">
              {plan.installments.map((inst) => {
                const st = STATUS_BADGE[inst.status];
                const canUpload = inst.status !== 'PAID';
                return (
                  <div
                    key={inst.id}
                    className={`rounded-2xl border bg-surface p-5 shadow-sm ${
                      inst.overdue ? 'border-red-300' : 'border-line-subtle'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-ink-primary">
                            Parcela {inst.installmentNumber}/{inst.totalInstallments}
                          </span>
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${st.cls}`}>
                            {st.label}
                          </span>
                          {inst.overdue && (
                            <span className="rounded-full bg-status-danger-bg px-2.5 py-0.5 text-[11px] font-bold text-status-danger-text">
                              Atrasada ({inst.daysOverdue}d)
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-ink-secondary">
                          Vencimento: <strong>{formatDateBr(inst.dueDate)}</strong> • Valor:{' '}
                          <strong>{formatBRL(inst.amountCents)}</strong>
                          {inst.paidCents > 0 && inst.status !== 'PAID' && (
                            <> • Pago: {formatBRL(inst.paidCents)} • Falta: {formatBRL(inst.remainingCents)}</>
                          )}
                        </p>
                        {inst.receiptSubmittedAt && (
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            Comprovante enviado em {formatDateTime(inst.receiptSubmittedAt)}
                          </p>
                        )}
                        {inst.reviewNotes && (
                          <p className="mt-1 text-xs font-medium text-ink-secondary">
                            Obs. Tesouraria: {inst.reviewNotes}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {inst.receiptUrl && (
                          <button
                            type="button"
                            onClick={() => openReceipt(inst.receiptUrl)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-ink-primary hover:bg-subtle"
                          >
                            <FileText className="h-3.5 w-3.5 text-accent-text" />
                            Ver comprovante
                          </button>
                        )}
                        {canUpload && (
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent-solid px-3.5 py-2 text-xs font-bold text-ink-inverse hover:bg-accent-hover">
                            <Upload className="h-3.5 w-3.5" />
                            {uploadingId === inst.id
                              ? 'Enviando...'
                              : inst.receiptUrl
                              ? 'Reenviar comprovante'
                              : 'Enviar comprovante Pix'}
                            <input
                              type="file"
                              className="hidden"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              disabled={uploadingId === inst.id}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadReceipt(inst.id, file);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        )}
                        {inst.status === 'PAID' && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-status-success-text">
                            <CheckCircle2 className="h-4 w-4" />
                            Quitada
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
