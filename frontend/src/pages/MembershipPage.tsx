import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, CreditCard, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { apiFetch, formatBRL, formatDateTime } from '../lib/api';
import { MembershipPlan, MembershipRecord, Order } from '../types';

export function MembershipPage() {
  const { user } = useAuth();
  const { get } = useSiteSettings();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [history, setHistory] = useState<MembershipRecord[]>([]);
  const [subscribingId, setSubscribingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<MembershipPlan[]>('/api/memberships/plans').then(setPlans).catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      apiFetch<MembershipRecord[]>('/api/memberships/me').then(setHistory).catch(() => {});
    }
  }, [user]);

  const handleSubscribe = async (planId: number) => {
    setError(null);
    if (!user) {
      navigate('/entrar?next=/associacao');
      return;
    }
    setSubscribingId(planId);
    try {
      const idemKey =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? `mem-${planId}-${crypto.randomUUID()}`
          : `mem-${planId}-${Date.now()}`;
      const order = await apiFetch<Order>(`/api/memberships/subscribe/${planId}`, {
        method: 'POST',
        headers: { 'Idempotency-Key': idemKey },
      });
      if (!order.sandboxPayment && order.checkoutUrl && order.checkoutUrl.startsWith('http')) {
        window.location.href = order.checkoutUrl;
      } else {
        navigate(`/pedidos?sandboxOrder=${order.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao iniciar associação.');
    } finally {
      setSubscribingId(null);
    }
  };

  return (
    <div>
      <section className="hero-stage border-b border-inverse-border py-14 text-ink-inverse">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h1 className="font-heading text-balance text-5xl font-extrabold uppercase sm:text-6xl">
            {get('membership_title')}
          </h1>
          <p className="mt-3 max-w-2xl text-pretty text-sm leading-relaxed text-ink-inverse-muted sm:text-base">
            {get('membership_subtitle')}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {user?.activeMember && (
          <div className="mb-10 overflow-hidden rounded-xl border border-inverse-border bg-inverse p-6 text-ink-inverse sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <img
                  src="/logo-metralha.png"
                  alt="Escudo Atlética Metralha"
                  className="h-14 w-14 rounded-full bg-surface p-1 ring-2 ring-gold-onDark"
                />
                <div>
                  <span className="inline-flex items-center gap-1 rounded-md bg-status-success-bg px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-status-success-text">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Carteirinha Digital Ativa
                  </span>
                  <h2 className="font-heading mt-1 text-3xl font-extrabold uppercase">
                    {user.name}
                  </h2>
                  <p className="text-xs text-ink-inverse-muted">
                    {user.activePlanName} • RA: {user.ra || 'Não informado'}
                  </p>
                </div>
              </div>
              <div className="rounded-lg border border-inverse-border bg-inverse-elevated px-5 py-3 text-right">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-gold-onDark">
                  Válido até
                </span>
                <span className="font-heading tabular-nums text-2xl font-bold text-ink-inverse">
                  {formatDateTime(user.membershipEndsAt)}
                </span>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-lg bg-status-danger-bg px-4 py-3 text-sm font-medium text-status-danger-text">
            {error}
          </div>
        )}

        <div className="grid gap-8 md:grid-cols-2">
          {plans.map((plan, idx) => {
            const highlighted = idx === 1;
            return (
              <div
                key={plan.id}
                className={`relative flex flex-col rounded-xl p-8 ${
                  highlighted
                    ? 'border border-gold-solid bg-inverse text-ink-inverse shadow-elevated'
                    : 'border border-transparent bg-surface text-ink-primary shadow-surface'
                }`}
              >
                {highlighted && (
                  <span className="absolute right-6 top-6 rounded-md bg-gold-solid px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-inverse">
                    Mais escolhido
                  </span>
                )}
                <span
                  className={`tabular-nums text-xs font-bold uppercase tracking-wider ${
                    highlighted ? 'text-gold-onDark' : 'text-accent-text'
                  }`}
                >
                  Vigência de {plan.durationDays} dias
                </span>
                <h2 className="font-heading mt-2 text-3xl font-extrabold uppercase">
                  {plan.name}
                </h2>
                <p
                  className={`mt-2 text-pretty text-sm ${
                    highlighted ? 'text-ink-inverse-muted' : 'text-ink-secondary'
                  }`}
                >
                  {plan.description}
                </p>

                <div className="mt-6 flex items-baseline gap-2">
                  <span
                    className={`font-heading tabular-nums text-5xl font-extrabold ${
                      highlighted ? 'text-gold-onDark' : 'text-ink-primary'
                    }`}
                  >
                    {formatBRL(plan.priceCents)}
                  </span>
                  <span
                    className={`text-xs ${
                      highlighted ? 'text-ink-inverse-muted' : 'text-ink-muted'
                    }`}
                  >
                    pagamento único via Pix ou cartão
                  </span>
                </div>

                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  {plan.benefits.map((benefit) => (
                    <li key={benefit} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          highlighted ? 'text-gold-onDark' : 'text-status-success-text'
                        }`}
                      />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  disabled={subscribingId === plan.id}
                  onClick={() => handleSubscribe(plan.id)}
                  className={`mt-8 flex w-full items-center justify-center gap-2 rounded-lg py-3.5 text-sm font-bold uppercase tracking-wider transition-[transform,background-color] duration-150 ease-out enabled:active:scale-[0.96] disabled:opacity-60 ${
                    highlighted
                      ? 'bg-gold-solid text-inverse hover:bg-gold-hover'
                      : 'bg-accent-solid text-ink-inverse hover:bg-accent-hover'
                  }`}
                >
                  <CreditCard className="h-4 w-4" />
                  {subscribingId === plan.id
                    ? 'Gerando checkout...'
                    : user?.activeMember
                      ? 'Estender associação'
                      : 'Assinar com PagBank'}
                </button>
              </div>
            );
          })}
        </div>

        {history.length > 0 && (
          <div className="mt-12 rounded-xl border border-transparent bg-surface p-6 shadow-surface">
            <h3 className="font-heading text-2xl font-bold text-ink-primary">
              Histórico de Associações
            </h3>
            <div className="mt-4 divide-y divide-line-subtle">
              {history.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <p className="font-bold text-ink-primary">{m.planName}</p>
                    <p className="tabular-nums text-xs text-ink-muted">
                      {formatDateTime(m.startsAt)} até {formatDateTime(m.endsAt)}
                    </p>
                  </div>
                  <span
                    className={`rounded-md px-2.5 py-1 text-xs font-bold uppercase ${
                      m.currentlyActive
                        ? 'bg-status-success-bg text-status-success-text'
                        : 'bg-subtle text-ink-secondary'
                    }`}
                  >
                    {m.currentlyActive ? 'Ativa' : m.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
