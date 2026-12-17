import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  PackageCheck,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatBRL, formatDateTime } from '../lib/api';
import { Order, OrderStatus } from '../types';

const STATUS_STYLE: Record<OrderStatus, { label: string; badge: string }> = {
  PENDING: { label: 'Aguardando pagamento', badge: 'bg-status-warning-bg text-status-warning-text' },
  PAID: { label: 'Pago', badge: 'bg-status-success-bg text-status-success-text' },
  CANCELED: { label: 'Cancelado', badge: 'bg-status-danger-bg text-status-danger-text' },
  EXPIRED: { label: 'Expirado', badge: 'bg-subtle text-ink-secondary' },
  REFUNDED: { label: 'Estornado', badge: 'bg-subtle text-ink-primary' },
};

export function OrdersPage() {
  const { user, refreshProfile } = useAuth();
  const [searchParams] = useSearchParams();
  const highlightId = Number(searchParams.get('sandboxOrder') || 0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<Order[]>('/api/orders/me');
      setOrders(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadOrders();
    } else {
      setLoading(false);
    }
  }, [user, loadOrders]);

  const simulate = async (orderId: number, status: 'PAID' | 'DECLINED' | 'REFUNDED') => {
    setBusyId(orderId);
    setFeedback(null);
    try {
      const updated = await apiFetch<Order>(`/api/orders/${orderId}/simulate-payment`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      await refreshProfile();
      setFeedback(
        status === 'PAID'
          ? `Pedido ${updated.code} aprovado no modo sandbox. Estoque baixado e associação ativada (se houver).`
          : `Status do pedido ${updated.code} atualizado para ${updated.status}.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao simular pagamento.');
    } finally {
      setBusyId(null);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-heading text-3xl font-extrabold uppercase text-ink-primary">
          Faça login para ver seus pedidos
        </h1>
        <Link
          to="/entrar?next=/pedidos"
          className="mt-6 inline-block rounded-lg bg-accent-solid px-6 py-3 text-sm font-bold uppercase text-ink-inverse transition-[transform,background-color] duration-150 ease-out hover:bg-accent-hover active:scale-[0.96]"
        >
          Entrar na minha conta
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-subtle pb-6">
        <h1 className="font-heading text-4xl font-extrabold uppercase text-ink-primary">
          Meus Pedidos
        </h1>
        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex items-center gap-2 rounded-lg border border-line-input bg-surface px-4 py-2 text-xs font-bold uppercase text-ink-secondary transition-[transform,background-color] duration-150 ease-out hover:bg-subtle enabled:active:scale-[0.96]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Atualizar
        </button>
      </div>

      {feedback && (
        <div className="mt-6 rounded-xl bg-status-success-bg px-4 py-3 text-sm font-medium text-status-success-text">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 motion-safe:animate-pulse rounded-xl bg-subtle" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-12 rounded-xl border border-dashed border-line-input bg-surface p-12 text-center">
          <p className="text-base font-bold text-ink-primary">Você ainda não realizou nenhum pedido.</p>
          <p className="mt-1 text-pretty text-sm text-ink-muted">
            Explore a loja oficial, os lotes do Intermed 2026 ou os planos de sócio.
          </p>
          <Link
            to="/loja"
            className="mt-5 inline-block rounded-lg bg-accent-solid px-5 py-2.5 text-xs font-bold uppercase text-ink-inverse transition-[transform,background-color] duration-150 ease-out hover:bg-accent-hover active:scale-[0.96]"
          >
            Ir para a Loja
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {orders.map((order) => {
            const meta = STATUS_STYLE[order.status];
            const isHighlighted = highlightId === order.id;

            return (
              <div
                key={order.id}
                className={`overflow-hidden rounded-xl bg-surface ${
                  isHighlighted
                    ? 'border-2 border-gold-solid shadow-elevated'
                    : 'border border-transparent shadow-surface'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle bg-canvas px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm font-bold text-ink-primary">{order.code}</span>
                    <span className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${meta.badge}`}>
                      {meta.label}
                    </span>
                    {order.delivered && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-inverse px-2.5 py-0.5 text-xs font-bold text-gold-onDark">
                        <PackageCheck className="h-3.5 w-3.5" />
                        Retirado / Entregue
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="tabular-nums text-xs text-ink-muted">
                      Criado em {formatDateTime(order.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="p-5">
                  <ul className="divide-y divide-line-subtle">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                        <div>
                          <p className="font-semibold text-ink-primary">
                            {item.quantity}x {item.title}
                          </p>
                          {item.variantLabel && (
                            <p className="text-xs text-ink-muted">{item.variantLabel}</p>
                          )}
                        </div>
                        <span className="tabular-nums font-bold text-ink-primary">
                          {formatBRL(item.unitPriceCents * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-line-subtle pt-4">
                    <div>
                      <span className="text-xs text-ink-muted">Total do pedido</span>
                      <p className="font-heading tabular-nums text-2xl font-extrabold text-ink-primary">
                        {formatBRL(order.totalCents)}
                      </p>
                      {order.couponCode && order.discountCents > 0 && (
                        <p className="mt-0.5 text-xs font-semibold text-status-success-text">
                          Cupom <span className="font-mono">{order.couponCode}</span> (-
                          {formatBRL(order.discountCents)})
                        </p>
                      )}
                      {order.status === 'PENDING' && (
                        <p className="mt-0.5 flex items-center gap-1 tabular-nums text-xs text-status-warning-text">
                          <Clock className="h-3.5 w-3.5" />
                          Reserva expira em {formatDateTime(order.expiresAt)}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {order.status === 'PENDING' && !order.sandboxPayment && order.checkoutUrl && (
                        <a
                          href={order.checkoutUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-lg bg-accent-solid px-4 py-2.5 text-xs font-bold uppercase text-ink-inverse transition-[transform,background-color] duration-150 ease-out hover:bg-accent-hover active:scale-[0.96]"
                        >
                          <CreditCard className="h-4 w-4" />
                          Pagar no PagBank
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}

                      {order.sandboxPayment && order.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => simulate(order.id, 'PAID')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-status-success-text px-4 py-2 text-xs font-bold uppercase text-ink-inverse transition-[transform,opacity] duration-150 ease-out hover:opacity-90 enabled:active:scale-[0.96] disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Simular Pagamento Aprovado
                          </button>
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => simulate(order.id, 'DECLINED')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-line-input bg-status-danger-bg px-3.5 py-2 text-xs font-bold uppercase text-status-danger-text transition-[transform,opacity] duration-150 ease-out hover:opacity-90 enabled:active:scale-[0.96] disabled:opacity-50"
                          >
                            <XCircle className="h-4 w-4" />
                            Recusar
                          </button>
                        </>
                      )}

                      {order.sandboxPayment && order.status === 'PAID' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => simulate(order.id, 'REFUNDED')}
                          className="rounded-lg border border-line-input px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-[transform,background-color] duration-150 ease-out hover:bg-subtle enabled:active:scale-[0.96]"
                        >
                          Simular Estorno (Sandbox)
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
