import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Edit3,
  Megaphone,
  Plus,
  QrCode,
  Ticket,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatBRL, formatDateTime, parsePriceToCents } from '../../lib/api';
import { CheckInResult, EventBatch, EventItem, EventTicket, PromoterReport } from '../../types';
import { useTableFilter } from '../../hooks/useTableFilter';
import { TableToolbar } from '../ui/TableToolbar';
import { PaginationBar } from '../ui/PaginationBar';

interface Props {
  onNotify: (msg: string) => void;
}

type EventsSubTab = 'events' | 'checkin' | 'promoters';

export function AdminEventsTab({ onNotify }: Props) {
  const [subTab, setSubTab] = useState<EventsSubTab>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [promoters, setPromoters] = useState<PromoterReport[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [eventTickets, setEventTickets] = useState<EventTicket[]>([]);
  const [loading, setLoading] = useState(true);

  // Novo evento / Editar evento
  const [showNewEvent, setShowNewEvent] = useState(false);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [evTitle, setEvTitle] = useState('');
  const [evVenue, setEvVenue] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evActive, setEvActive] = useState(true);

  // Novo lote / Editar lote
  const [editingBatchId, setEditingBatchId] = useState<number | null>(null);
  const [batchName, setBatchName] = useState('');
  const [batchOrder, setBatchOrder] = useState('1');
  const [batchPrice, setBatchPrice] = useState('60.00');
  const [batchMemberPrice, setBatchMemberPrice] = useState('45.00');
  const [batchQty, setBatchQty] = useState('100');
  const [batchCombo, setBatchCombo] = useState(false);
  const [batchComboSize, setBatchComboSize] = useState('4');

  // Portaria QR
  const [qrInput, setQrInput] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [lastCheckIn, setLastCheckIn] = useState<CheckInResult | null>(null);

  // Novo Promoter
  const [promoName, setPromoName] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoPhone, setPromoPhone] = useState('');
  const [promoCommission, setPromoCommission] = useState('10');

  const ticketsTable = useTableFilter<EventTicket>({
    items: eventTickets,
    getSearchValues: (t) => [
      t.holderName,
      t.holderCpf,
      t.holderEmail,
      t.qrToken,
      t.batchName,
      t.promoterCode,
    ],
    filterPredicate: (t, f) => {
      if (f === 'ACTIVE') return t.status === 'ACTIVE';
      if (f === 'CHECKED_IN') return t.status === 'CHECKED_IN';
      return true;
    },
    initialPageSize: 10,
  });

  const promotersTable = useTableFilter<PromoterReport>({
    items: promoters,
    getSearchValues: (p) => [p.name, p.code, p.phone, p.email],
    filterPredicate: (p, f) => {
      if (f === 'ACTIVE') return p.active;
      if (f === 'INACTIVE') return !p.active;
      return true;
    },
    initialPageSize: 10,
  });

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [ev, pr] = await Promise.all([
        apiFetch<EventItem[]>('/api/admin/events'),
        apiFetch<PromoterReport[]>('/api/admin/events/promoters'),
      ]);
      setEvents(ev);
      setPromoters(pr);
      if (ev.length > 0) {
        setSelectedEventId((prev) => (prev === null ? ev[0].id : prev));
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao carregar eventos.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (selectedEventId !== null) {
      apiFetch<EventTicket[]>(`/api/admin/events/${selectedEventId}/tickets`)
        .then(setEventTickets)
        .catch(() => {});
    }
  }, [selectedEventId]);

  const selectedEvent = events.find((e) => e.id === selectedEventId) || null;

  const startEditEvent = (ev: EventItem) => {
    setEditingEventId(ev.id);
    setEvTitle(ev.title);
    setEvVenue(ev.venue);
    const localDt = new Date(ev.eventDate);
    const pad = (n: number) => String(n).padStart(2, '0');
    setEvDate(
      `${localDt.getFullYear()}-${pad(localDt.getMonth() + 1)}-${pad(localDt.getDate())}T${pad(localDt.getHours())}:${pad(localDt.getMinutes())}`
    );
    setEvDesc(ev.description || '');
    setEvActive(ev.active);
    setShowNewEvent(true);
  };

  const resetEventForm = () => {
    setShowNewEvent(false);
    setEditingEventId(null);
    setEvTitle('');
    setEvVenue('');
    setEvDate('');
    setEvDesc('');
    setEvActive(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        title: evTitle,
        venue: evVenue,
        eventDate: new Date(evDate).toISOString(),
        description: evDesc,
        active: evActive,
      };
      if (editingEventId) {
        const updated = await apiFetch<EventItem>(`/api/admin/events/${editingEventId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        resetEventForm();
        onNotify(`Evento "${updated.title}" atualizado com sucesso!`);
      } else {
        const created = await apiFetch<EventItem>('/api/admin/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        resetEventForm();
        setSelectedEventId(created.id);
        onNotify(`Evento "${created.title}" criado! Agora adicione os lotes de ingressos.`);
      }
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar evento.');
    }
  };

  const startEditBatch = (b: EventBatch) => {
    setEditingBatchId(b.id);
    setBatchName(b.name);
    setBatchOrder(String(b.batchOrder));
    setBatchPrice((b.priceCents / 100).toFixed(2));
    setBatchMemberPrice((b.memberPriceCents / 100).toFixed(2));
    setBatchQty(String(b.quantityTotal));
    setBatchCombo(b.combo);
    setBatchComboSize(String(b.comboSize));
  };

  const resetBatchForm = () => {
    setEditingBatchId(null);
    setBatchName('');
    setBatchOrder('1');
    setBatchPrice('60.00');
    setBatchMemberPrice('45.00');
    setBatchQty('100');
    setBatchCombo(false);
    setBatchComboSize('4');
  };

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    const payload = {
      name: batchName,
      batchOrder: Number(batchOrder),
      priceCents: parsePriceToCents(batchPrice),
      memberPriceCents: parsePriceToCents(batchMemberPrice),
      quantityTotal: Number(batchQty),
      combo: batchCombo,
      comboSize: batchCombo ? Number(batchComboSize) : 1,
    };
    try {
      if (editingBatchId) {
        await apiFetch<EventItem>(`/api/admin/events/batches/${editingBatchId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify('Lote atualizado com sucesso!');
      } else {
        await apiFetch<EventItem>(`/api/admin/events/${selectedEvent.id}/batches`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify('Lote adicionado ao evento!');
      }
      resetBatchForm();
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar lote.');
    }
  };

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrInput.trim()) return;
    setCheckingIn(true);
    try {
      const res = await apiFetch<CheckInResult>('/api/admin/events/checkin', {
        method: 'POST',
        body: JSON.stringify({ qrToken: qrInput.trim() }),
      });
      setLastCheckIn(res);
      setQrInput('');
      onNotify(res.message);
      if (selectedEventId !== null) {
        apiFetch<EventTicket[]>(`/api/admin/events/${selectedEventId}/tickets`)
          .then(setEventTickets)
          .catch(() => {});
      }
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao validar QR Code.');
    } finally {
      setCheckingIn(false);
    }
  };

  const handleCreatePromoter = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch<PromoterReport>('/api/admin/events/promoters', {
        method: 'POST',
        body: JSON.stringify({
          name: promoName,
          code: promoCode.toUpperCase(),
          phone: promoPhone,
          commissionPercent: Number(promoCommission),
        }),
      });
      setPromoName('');
      setPromoCode('');
      setPromoPhone('');
      onNotify('Promoter cadastrado com sucesso!');
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao cadastrar promoter.');
    }
  };

  const handleTogglePromoter = async (id: number) => {
    try {
      await apiFetch(`/api/admin/events/promoters/${id}/toggle`, { method: 'PATCH' });
      onNotify('Status do promoter atualizado.');
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao alterar promoter.');
    }
  };

  const copyPromoLink = (sharePath: string) => {
    const full = `${window.location.origin}${sharePath}`;
    navigator.clipboard.writeText(full);
    onNotify(`Link copiado: ${full}`);
  };

  if (loading && events.length === 0) {
    return <div className="mt-6 h-40 motion-safe:animate-pulse rounded-2xl bg-subtle" />;
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Ticket className="h-5 w-5 text-emerald-600" />
            <h2 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
              Eventos, Portaria QR e Promoters
            </h2>
          </div>
          <p className="text-xs text-ink-muted">
            Virada automática de lotes, combos, leitura de QR Code bloqueando duplicidade e comissão de promoters.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showNewEvent) resetEventForm();
            else setShowNewEvent(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold uppercase text-white shadow hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Novo Evento
        </button>
      </div>

      {showNewEvent && (
        <form
          onSubmit={handleSaveEvent}
          className="grid gap-3 rounded-2xl border border-emerald-300 bg-surface p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="sm:col-span-2 lg:col-span-3">
            <h3 className="font-heading text-lg font-extrabold uppercase text-ink-primary">
              {editingEventId ? 'Editar Evento' : 'Novo Evento'}
            </h3>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-ink-secondary">Título</label>
            <input
              required
              placeholder="Ex.: Calourada Medicina UFMT"
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-ink-secondary">Local</label>
            <input
              required
              placeholder="Ex.: Espaço Cuiabá"
              value={evVenue}
              onChange={(e) => setEvVenue(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-ink-secondary">Data e Hora</label>
            <input
              type="datetime-local"
              required
              value={evDate}
              onChange={(e) => setEvDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-ink-secondary">Descrição</label>
            <input
              placeholder="Open bar, atrações, regras..."
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-end">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-ink-primary">
              <input
                type="checkbox"
                checked={evActive}
                onChange={(e) => setEvActive(e.target.checked)}
              />
              Evento visível na loja pública
            </label>
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
            <button
              type="button"
              onClick={resetEventForm}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold uppercase text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700"
            >
              {editingEventId ? 'Salvar Alterações' : 'Salvar Evento'}
            </button>
          </div>
        </form>
      )}

      {/* Sub-abas */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: 'events', label: `Eventos & Lotes (${events.length})`, icon: Ticket },
            { id: 'checkin', label: 'Portaria QR Code', icon: QrCode },
            { id: 'promoters', label: `Promoters (${promoters.length})`, icon: Megaphone },
          ] as const
        ).map((item) => {
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-bold uppercase transition ${
                active
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-600'
              }`}
            >
              {active ? '✓ ' : ''}
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 1. EVENTOS & LOTES */}
      {subTab === 'events' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {events.map((ev) => {
              const active = ev.id === selectedEventId;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedEventId(ev.id)}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 bg-white text-slate-600'
                  }`}
                >
                  {active ? '✓ ' : ''}
                  {ev.title} ({ev.totalSold} vendidos • {ev.checkedInCount} check-ins)
                </button>
              );
            })}
          </div>

          {selectedEvent && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-heading text-xl font-extrabold uppercase text-ink-primary">
                      {selectedEvent.title}
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      {selectedEvent.venue} • {formatDateTime(selectedEvent.eventDate)}
                      {!selectedEvent.active && ' • (Oculto)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startEditEvent(selectedEvent)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold uppercase text-ink-primary hover:bg-subtle"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-accent-text" />
                    Editar Evento
                  </button>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedEvent.batches.map((b) => (
                    <div
                      key={b.id}
                      className={`rounded-xl border p-4 ${
                        b.currentForSale ? 'border-emerald-500 bg-emerald-50/40' : 'border-slate-200 bg-canvas'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-ink-primary">{b.name}</span>
                        {b.currentForSale ? (
                          <span className="rounded bg-status-success-bg px-2 py-0.5 text-[10px] font-bold uppercase text-status-success-text">
                            À venda
                          </span>
                        ) : b.available === 0 ? (
                          <span className="rounded bg-status-danger-bg px-2 py-0.5 text-[10px] font-bold uppercase text-status-danger-text">
                            Esgotado
                          </span>
                        ) : (
                          <span className="rounded bg-subtle px-2 py-0.5 text-[10px] font-bold uppercase text-ink-secondary">
                            Aguardando virada
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-ink-secondary">
                        Geral: <strong>{formatBRL(b.priceCents)}</strong> • Sócio:{' '}
                        <strong>{formatBRL(b.memberPriceCents)}</strong>
                      </p>
                      <div className="mt-1 flex items-center justify-between text-xs text-ink-muted">
                        <span>
                          Vendidos: {b.quantitySold}/{b.quantityTotal}
                          {b.combo ? ` • Combo (${b.comboSize}x)` : ` • Ordem #${b.batchOrder}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => startEditBatch(b)}
                          className="inline-flex items-center gap-1 font-bold text-ink-primary hover:underline"
                        >
                          <Edit3 className="h-3 w-3" />
                          Editar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Adicionar / Editar lote */}
                <form
                  onSubmit={handleSaveBatch}
                  className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-6"
                >
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                      {editingBatchId ? 'Editando Lote / Combo' : 'Nome do Novo Lote / Combo'}
                    </label>
                    <input
                      required
                      placeholder="Ex.: 3º Lote / Combo 5 Amigos"
                      value={batchName}
                      onChange={(e) => setBatchName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-ink-secondary">Ordem</label>
                    <input
                      type="number"
                      min={1}
                      value={batchOrder}
                      onChange={(e) => setBatchOrder(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                      Geral (R$)
                    </label>
                    <input
                      value={batchPrice}
                      onChange={(e) => setBatchPrice(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                      Sócio (R$)
                    </label>
                    <input
                      value={batchMemberPrice}
                      onChange={(e) => setBatchMemberPrice(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-ink-secondary">Qtd</label>
                    <input
                      type="number"
                      min={1}
                      value={batchQty}
                      onChange={(e) => setBatchQty(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-ink-primary">
                      <input
                        type="checkbox"
                        checked={batchCombo}
                        onChange={(e) => setBatchCombo(e.target.checked)}
                      />
                      É Combo?
                    </label>
                    {batchCombo && (
                      <input
                        type="number"
                        min={2}
                        max={20}
                        value={batchComboSize}
                        onChange={(e) => setBatchComboSize(e.target.value)}
                        className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                        placeholder="Qtd ingr."
                      />
                    )}
                  </div>
                  <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                    {editingBatchId && (
                      <button
                        type="button"
                        onClick={resetBatchForm}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold uppercase text-slate-600"
                      >
                        Cancelar
                      </button>
                    )}
                    <button
                      type="submit"
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700"
                    >
                      {editingBatchId ? 'Salvar Lote' : '+ Adicionar Lote'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. PORTARIA QR CODE */}
      {subTab === 'checkin' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-surface p-6 shadow-sm">
            <h3 className="font-heading text-xl font-extrabold uppercase text-ink-primary">
              Leitura Rápida de Portaria (QR Code)
            </h3>
            <p className="text-xs text-ink-muted">
              Aponte o leitor ou cole/digite o código QR do ingresso (ex.: <span className="font-mono">MTR-...</span>). Ingressos já usados são bloqueados automaticamente.
            </p>

            <form onSubmit={handleCheckIn} className="mt-4 flex flex-wrap gap-2">
              <input
                autoFocus
                placeholder="MTR-XXXXXXXXXXXXXXXX"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                className="min-w-[260px] flex-1 rounded-xl border border-line-input bg-white px-4 py-3 font-mono text-sm uppercase text-ink-primary focus:border-ink-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={checkingIn}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-xs font-bold uppercase text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <QrCode className="h-4 w-4" />
                {checkingIn ? 'Validando...' : 'Validar Entrada'}
              </button>
            </form>

            {lastCheckIn && (
              <div
                className={`mt-5 flex items-start gap-3 rounded-2xl border p-5 ${
                  lastCheckIn.valid
                    ? 'border-emerald-400 bg-status-success-bg text-status-success-text'
                    : 'border-status-danger-text/40 bg-status-danger-bg text-status-danger-text'
                }`}
              >
                {lastCheckIn.valid ? (
                  <CheckCircle2 className="h-7 w-7 shrink-0" />
                ) : (
                  <XCircle className="h-7 w-7 shrink-0" />
                )}
                <div>
                  <p className="text-base font-extrabold">{lastCheckIn.message}</p>
                  {lastCheckIn.ticket && (
                    <p className="mt-1 text-xs">
                      Titular: <strong>{lastCheckIn.ticket.holderName}</strong> •{' '}
                      {lastCheckIn.ticket.eventTitle} ({lastCheckIn.ticket.batchName})
                      {lastCheckIn.ticket.checkedInAt &&
                        ` • Check-in em ${formatDateTime(lastCheckIn.ticket.checkedInAt)}`}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Lista de ingressos emitidos */}
          {selectedEvent && (
            <div className="space-y-3">
              <TableToolbar
                query={ticketsTable.query}
                onQueryChange={ticketsTable.setQuery}
                placeholder="Buscar ingresso por titular, CPF, e-mail, código QR, lote ou promoter..."
                totalFiltered={ticketsTable.totalFiltered}
                totalItems={eventTickets.length}
                filterValue={ticketsTable.filterValue}
                onFilterChange={ticketsTable.setFilterValue}
                filterOptions={[
                  { value: 'ALL', label: 'Todos' },
                  { value: 'ACTIVE', label: 'Ativos (não entrou)' },
                  { value: 'CHECKED_IN', label: 'Check-in realizado' },
                ]}
              />
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-surface shadow-sm">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-canvas text-left font-bold uppercase text-ink-muted">
                    <tr>
                      <th className="px-4 py-3">Titular</th>
                      <th className="px-4 py-3">Lote</th>
                      <th className="px-4 py-3">Código QR</th>
                      <th className="px-4 py-3">Promoter</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ticketsTable.paginatedItems.map((t) => (
                      <tr key={t.id}>
                        <td className="px-4 py-3 font-bold text-ink-primary">
                          {t.holderName}
                          <span className="block text-[11px] font-normal text-ink-muted">
                            {t.holderCpf || t.holderEmail || ''}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-ink-secondary">{t.batchName}</td>
                        <td className="px-4 py-3 font-mono text-ink-primary">{t.qrToken}</td>
                        <td className="px-4 py-3 font-mono text-ink-secondary">
                          {t.promoterCode || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded px-2 py-0.5 font-bold ${
                              t.status === 'CHECKED_IN'
                                ? 'bg-status-success-bg text-status-success-text'
                                : t.status === 'ACTIVE'
                                  ? 'bg-subtle text-ink-primary'
                                  : 'bg-status-danger-bg text-status-danger-text'
                            }`}
                          >
                            {t.status === 'CHECKED_IN'
                              ? `Check-in (${formatDateTime(t.checkedInAt)})`
                              : t.status === 'ACTIVE'
                                ? 'Ativo'
                                : 'Cancelado'}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {ticketsTable.paginatedItems.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-ink-muted">
                          Nenhum ingresso encontrado para esta busca.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                <PaginationBar
                  page={ticketsTable.page}
                  totalPages={ticketsTable.totalPages}
                  pageSize={ticketsTable.pageSize}
                  totalFiltered={ticketsTable.totalFiltered}
                  startItem={ticketsTable.startItem}
                  endItem={ticketsTable.endItem}
                  onPageChange={ticketsTable.setPage}
                  onPageSizeChange={ticketsTable.setPageSize}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. PROMOTERS */}
      {subTab === 'promoters' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreatePromoter}
            className="grid gap-3 rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-5"
          >
            <div>
              <label className="block text-[11px] font-bold uppercase text-ink-secondary">Nome</label>
              <input
                required
                placeholder="Ex.: Turma 72 / João"
                value={promoName}
                onChange={(e) => setPromoName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-ink-secondary">Código</label>
              <input
                required
                placeholder="EX: TURMA72"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs uppercase"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-ink-secondary">WhatsApp</label>
              <input
                placeholder="(65) 99999-9999"
                value={promoPhone}
                onChange={(e) => setPromoPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-ink-secondary">
                Comissão (%)
              </label>
              <input
                type="number"
                min={0}
                max={50}
                value={promoCommission}
                onChange={(e) => setPromoCommission(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700"
              >
                + Cadastrar Promoter
              </button>
            </div>
          </form>

          <TableToolbar
            query={promotersTable.query}
            onQueryChange={promotersTable.setQuery}
            placeholder="Buscar promoter por nome, código ou WhatsApp..."
            totalFiltered={promotersTable.totalFiltered}
            totalItems={promoters.length}
            filterValue={promotersTable.filterValue}
            onFilterChange={promotersTable.setFilterValue}
            filterOptions={[
              { value: 'ALL', label: 'Todos' },
              { value: 'ACTIVE', label: 'Ativos' },
              { value: 'INACTIVE', label: 'Inativos' },
            ]}
          />

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-surface shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-canvas text-left font-bold uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Promoter</th>
                  <th className="px-4 py-3">Código / Link</th>
                  <th className="px-4 py-3 text-right">Ingressos</th>
                  <th className="px-4 py-3 text-right">Vendas Brutas</th>
                  <th className="px-4 py-3 text-right">Comissão</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {promotersTable.paginatedItems.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-bold text-ink-primary">
                      {p.name}
                      <span className="block text-[11px] font-normal text-ink-muted">{p.phone || ''}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold text-accent-text">{p.code}</span>
                      <button
                        type="button"
                        onClick={() => copyPromoLink(p.sharePath)}
                        className="ml-2 inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-ink-secondary hover:bg-subtle"
                      >
                        <Copy className="h-3 w-3" />
                        Copiar link
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{p.ticketsSold}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatBRL(p.grossRevenueCents)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700">
                      {formatBRL(p.commissionCents)} ({p.commissionPercent}%)
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleTogglePromoter(p.id)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                          p.active
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 bg-white text-slate-600'
                        }`}
                      >
                        {p.active ? '✓ Ativo' : 'Inativo'}
                      </button>
                    </td>
                  </tr>
                ))}
                {promotersTable.paginatedItems.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                      Nenhum promoter encontrado para esta busca.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <PaginationBar
              page={promotersTable.page}
              totalPages={promotersTable.totalPages}
              pageSize={promotersTable.pageSize}
              totalFiltered={promotersTable.totalFiltered}
              startItem={promotersTable.startItem}
              endItem={promotersTable.endItem}
              onPageChange={promotersTable.setPage}
              onPageSizeChange={promotersTable.setPageSize}
            />
          </div>
        </div>
      )}
    </div>
  );
}
