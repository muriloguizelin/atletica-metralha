import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowRightLeft, Calendar, MapPin, QrCode, Tag, Ticket } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatBRL, formatDateTime } from '../lib/api';
import { EventBatch, EventItem, EventTicket } from '../types';

export function EventsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialPromo = (searchParams.get('promo') || '').toUpperCase();

  const [tab, setTab] = useState<'catalog' | 'tickets'>('catalog');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [myTickets, setMyTickets] = useState<EventTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Compra rápida
  const [buyingBatch, setBuyingBatch] = useState<{ event: EventItem; batch: EventBatch } | null>(null);
  const [qty, setQty] = useState('1');
  const [holderName, setHolderName] = useState('');
  const [holderCpf, setHolderCpf] = useState('');
  const [promoterCode, setPromoterCode] = useState(initialPromo);
  const [submitting, setSubmitting] = useState(false);

  // Transferência de ingresso
  const [transferringTicket, setTransferringTicket] = useState<EventTicket | null>(null);
  const [newHolderName, setNewHolderName] = useState('');
  const [newHolderCpf, setNewHolderCpf] = useState('');
  const [newHolderEmail, setNewHolderEmail] = useState('');

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const ev = await apiFetch<EventItem[]>('/api/events');
      setEvents(ev);
      if (user) {
        const t = await apiFetch<EventTicket[]>('/api/events/my-tickets');
        setMyTickets(t);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    if (user && !holderName) {
      setHolderName(user.name);
      setHolderCpf(user.cpf || '');
    }
  }, [user, holderName]);

  const handlePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyingBatch) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const issued = await apiFetch<EventTicket[]>(`/api/events/${buyingBatch.event.id}/tickets`, {
        method: 'POST',
        body: JSON.stringify({
          batchId: buyingBatch.batch.id,
          quantity: Number(qty) || 1,
          holderName,
          holderCpf,
          promoterCode: promoterCode.trim() || null,
        }),
      });
      setBuyingBatch(null);
      setTab('tickets');
      setFeedback(`${issued.length} ingresso(s) emitido(s) com QR Code único! Apresente na portaria.`);
      await loadEvents();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao emitir ingresso.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferringTicket) return;
    setFeedback(null);
    try {
      await apiFetch<EventTicket>(`/api/events/tickets/${transferringTicket.id}/transfer`, {
        method: 'POST',
        body: JSON.stringify({
          newHolderName,
          newHolderCpf,
          newHolderEmail,
        }),
      });
      setTransferringTicket(null);
      setNewHolderName('');
      setNewHolderCpf('');
      setNewHolderEmail('');
      setFeedback('Ingresso transferido! Um novo QR Code foi gerado e o anterior foi invalidado.');
      await loadEvents();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao transferir ingresso.');
    }
  };

  return (
    <div>
      <section className="hero-stage text-ink-inverse">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-onDark/40 bg-inverse-elevated px-3 py-1 text-xs font-bold uppercase tracking-wider text-gold-onDark">
            <Ticket className="h-3.5 w-3.5" />
            Festas, Cervejadas & Calouradas
          </span>
          <h1 className="font-heading mt-3 text-5xl font-extrabold uppercase">
            Eventos & Ingressos QR
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-inverse-muted">
            Garanta seu ingresso com virada automática de lotes, desconto exclusivo para Sócios Metralha, QR Code nominal e transferência controlada.
          </p>
          {initialPromo && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-gold-onDark/40 bg-inverse-elevated px-3.5 py-2 text-xs font-bold text-gold-onDark">
              <Tag className="h-4 w-4" />
              Código de Promoter aplicado automaticamente: <span className="font-mono">{initialPromo}</span>
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap gap-2 border-b border-line-subtle pb-4">
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`rounded-lg border px-4 py-2 text-xs font-bold uppercase transition ${
              tab === 'catalog'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white text-slate-600'
            }`}
          >
            {tab === 'catalog' ? '✓ ' : ''}Próximos Eventos ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('tickets')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-bold uppercase transition ${
              tab === 'tickets'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white text-slate-600'
            }`}
          >
            <QrCode className="h-3.5 w-3.5" />
            {tab === 'tickets' ? '✓ ' : ''}Meus Ingressos QR ({myTickets.length})
          </button>
        </div>

        {feedback && (
          <div className="mt-5 rounded-xl border border-emerald-300 bg-status-success-bg px-4 py-3 text-sm font-semibold text-status-success-text">
            {feedback}
          </div>
        )}

        {loading ? (
          <div className="mt-8 h-48 motion-safe:animate-pulse rounded-2xl bg-subtle" />
        ) : tab === 'catalog' ? (
          <div className="mt-8 space-y-6">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="overflow-hidden rounded-2xl border border-line-subtle bg-surface shadow-sm"
              >
                <div className="border-b border-line-subtle bg-canvas px-6 py-5">
                  <h2 className="font-heading text-3xl font-extrabold uppercase text-ink-primary">
                    {ev.title}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap gap-4 text-xs font-semibold text-ink-secondary">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-accent-text" />
                      {formatDateTime(ev.eventDate)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-accent-text" />
                      {ev.venue}
                    </span>
                  </div>
                  {ev.description && (
                    <p className="mt-2 text-sm text-ink-secondary">{ev.description}</p>
                  )}
                </div>

                <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
                  {ev.batches.map((b) => {
                    const price = user?.activeMember ? b.memberPriceCents : b.priceCents;
                    return (
                      <div
                        key={b.id}
                        className={`flex flex-col justify-between rounded-xl border p-4 ${
                          b.currentForSale
                            ? 'border-line-input bg-surface'
                            : 'border-line-subtle bg-canvas opacity-65'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-extrabold text-ink-primary">{b.name}</span>
                            {b.combo && (
                              <span className="rounded bg-gold-subtle px-2 py-0.5 text-[10px] font-bold uppercase text-ink-primary">
                                Combo {b.comboSize}x
                              </span>
                            )}
                          </div>
                          <p className="font-heading mt-2 text-3xl font-extrabold text-ink-primary">
                            {formatBRL(price)}
                          </p>
                          <p className="text-xs text-ink-muted">
                            Sócio: {formatBRL(b.memberPriceCents)} • Geral: {formatBRL(b.priceCents)}
                          </p>
                          <p className="mt-1 text-[11px] font-semibold text-ink-secondary">
                            {b.available > 0 ? `${b.available} disponíveis` : 'Lote esgotado'}
                          </p>
                        </div>

                        <div className="mt-4">
                          {b.currentForSale ? (
                            user ? (
                              <button
                                type="button"
                                onClick={() => setBuyingBatch({ event: ev, batch: b })}
                                className="w-full rounded-lg bg-accent-solid py-2.5 text-xs font-bold uppercase text-ink-inverse hover:bg-accent-hover"
                              >
                                Comprar {b.combo ? 'Combo' : 'Ingresso'}
                              </button>
                            ) : (
                              <Link
                                to="/entrar?next=/eventos"
                                className="block w-full rounded-lg bg-accent-solid py-2.5 text-center text-xs font-bold uppercase text-ink-inverse hover:bg-accent-hover"
                              >
                                Entrar para Comprar
                              </Link>
                            )
                          ) : (
                            <span className="block w-full rounded-lg bg-subtle py-2 text-center text-xs font-bold uppercase text-ink-muted">
                              {b.available === 0 ? 'Esgotado' : 'Abre na virada do lote'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : !user ? (
          <div className="mt-10 rounded-2xl border border-line-subtle bg-surface p-10 text-center">
            <p className="text-sm text-ink-secondary">Faça login para acessar seus ingressos QR.</p>
            <Link
              to="/entrar?next=/eventos"
              className="mt-4 inline-block rounded-lg bg-accent-solid px-5 py-2.5 text-xs font-bold uppercase text-ink-inverse"
            >
              Entrar
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {myTickets.map((t) => (
              <div
                key={t.id}
                className="flex flex-col justify-between rounded-2xl border border-line-subtle bg-surface p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase text-accent-text">
                      {t.batchName}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        t.status === 'ACTIVE'
                          ? 'bg-status-success-bg text-status-success-text'
                          : 'bg-subtle text-ink-muted'
                      }`}
                    >
                      {t.status === 'ACTIVE'
                        ? 'Válido'
                        : t.status === 'CHECKED_IN'
                          ? 'Utilizado'
                          : 'Cancelado'}
                    </span>
                  </div>
                  <h3 className="font-heading mt-1 text-2xl font-extrabold uppercase text-ink-primary">
                    {t.eventTitle}
                  </h3>
                  <p className="text-xs text-ink-secondary">
                    {t.eventVenue} • {formatDateTime(t.eventDate)}
                  </p>

                  <div className="my-5 flex flex-col items-center rounded-xl border border-line-subtle bg-white p-4">
                    <QRCodeSVG value={t.qrToken} size={156} level="M" />
                    <span className="mt-2 font-mono text-xs font-bold tracking-wider text-ink-primary">
                      {t.qrToken}
                    </span>
                  </div>

                  <div className="text-xs text-ink-secondary">
                    <p>
                      Titular: <strong className="text-ink-primary">{t.holderName}</strong>
                    </p>
                    {t.holderCpf && <p>CPF: {t.holderCpf}</p>}
                    {t.promoterCode && <p>Promoter: {t.promoterCode}</p>}
                    {t.transferredAt && (
                      <p className="mt-1 text-[11px] text-ink-muted">
                        Transferido em {formatDateTime(t.transferredAt)}
                      </p>
                    )}
                  </div>
                </div>

                {t.status === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => setTransferringTicket(t)}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-line-input bg-surface py-2 text-xs font-bold uppercase text-ink-primary hover:bg-subtle"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    Transferir Ingresso
                  </button>
                )}
              </div>
            ))}
            {myTickets.length === 0 && (
              <div className="col-span-full rounded-2xl border border-line-subtle bg-surface p-10 text-center text-sm text-ink-muted">
                Você ainda não possui ingressos emitidos.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal de Compra */}
      {buyingBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handlePurchase}
            className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-elevated"
          >
            <h3 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
              Emitir Ingresso — {buyingBatch.batch.name}
            </h3>
            <p className="text-xs text-ink-secondary">{buyingBatch.event.title}</p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  Nome do Portador
                </label>
                <input
                  required
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-ink-secondary">CPF</label>
                  <input
                    value={holderCpf}
                    onChange={(e) => setHolderCpf(e.target.value)}
                    placeholder="000.000.000-00"
                    className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-ink-secondary">
                    Quantidade
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={Math.min(10, buyingBatch.batch.available)}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  Código de Promoter (opcional)
                </label>
                <input
                  placeholder="Ex.: BATERIA, CALOUROS"
                  value={promoterCode}
                  onChange={(e) => setPromoterCode(e.target.value.toUpperCase())}
                  className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 font-mono text-sm uppercase"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBuyingBatch(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold uppercase text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-accent-solid px-5 py-2 text-xs font-bold uppercase text-ink-inverse hover:bg-accent-hover disabled:opacity-60"
              >
                {submitting ? 'Emitindo...' : 'Confirmar e Gerar QR'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal de Transferência */}
      {transferringTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleTransfer}
            className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-elevated"
          >
            <h3 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
              Transferir Ingresso
            </h3>
            <p className="mt-1 text-xs text-ink-secondary">
              Ao transferir, o QR Code anterior será invalidado automaticamente e um novo QR será gerado para o novo titular.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  Nome do Novo Titular
                </label>
                <input
                  required
                  value={newHolderName}
                  onChange={(e) => setNewHolderName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  CPF do Novo Titular
                </label>
                <input
                  value={newHolderCpf}
                  onChange={(e) => setNewHolderCpf(e.target.value)}
                  placeholder="000.000.000-00"
                  className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  E-mail do Novo Titular
                </label>
                <input
                  type="email"
                  value={newHolderEmail}
                  onChange={(e) => setNewHolderEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferringTicket(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold uppercase text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700"
              >
                Confirmar Transferência
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
