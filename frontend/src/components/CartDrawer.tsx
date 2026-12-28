import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, Crown, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { apiFetch, formatBRL } from '../lib/api';
import { CouponValidation, Order } from '../types';

export function CartDrawer() {
  const { items, drawerOpen, setDrawerOpen, updateQuantity, removeItem, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidation | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkoutIdemKey, setCheckoutIdemKey] = useState<string>(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `ord-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  // Gera nova chave de idempotência quando os itens ou o cupom mudam
  const cartSignature = `${items.map((i) => `${i.key}:${i.quantity}`).join('|')}|${appliedCoupon?.code || ''}`;
  useEffect(() => {
    setCheckoutIdemKey(
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `ord-${Date.now()}-${Math.random().toString(36).slice(2)}`
    );
  }, [cartSignature]);

  const isMember = Boolean(user?.activeMember);
  const regularTotal = items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0);
  const memberTotal = items.reduce((sum, i) => sum + i.memberPriceCents * i.quantity, 0);
  const subtotalCents = isMember ? memberTotal : regularTotal;
  const potentialSavings = regularTotal - memberTotal;

  // Revalidate applied coupon when subtotal changes
  useEffect(() => {
    if (!appliedCoupon || subtotalCents <= 0) {
      if (subtotalCents <= 0 && appliedCoupon) setAppliedCoupon(null);
      return;
    }
    apiFetch<CouponValidation>('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code: appliedCoupon.code, subtotalCents }),
    })
      .then((res) => {
        setAppliedCoupon(res);
        setCouponError(null);
      })
      .catch((err) => {
        setAppliedCoupon(null);
        setCouponError(err instanceof Error ? err.message : 'Cupom não aplicável ao novo total.');
      });
  }, [subtotalCents]);

  if (!drawerOpen) return null;

  const discountCents = appliedCoupon?.discountCents ?? 0;
  const effectiveTotal = Math.max(100, subtotalCents - discountCents);

  const handleApplyCoupon = async () => {
    const clean = couponInput.trim().toUpperCase();
    if (!clean) return;
    setCouponLoading(true);
    setCouponError(null);
    try {
      const res = await apiFetch<CouponValidation>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: clean, subtotalCents }),
      });
      setAppliedCoupon(res);
      setCouponInput(res.code);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Cupom inválido.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleCheckout = async () => {
    setError(null);
    if (!user) {
      setDrawerOpen(false);
      navigate('/entrar?next=/loja');
      return;
    }

    setSubmitting(true);
    try {
      const order = await apiFetch<Order>('/api/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': checkoutIdemKey },
        body: JSON.stringify({
          items: items.map((item) => ({
            itemType: item.itemType,
            referenceId: item.referenceId,
            quantity: item.quantity,
            metadataJson: item.metadataJson || null,
          })),
          couponCode: appliedCoupon?.code || null,
        }),
      });

      clearCart();
      setAppliedCoupon(null);
      setCouponInput('');
      setDrawerOpen(false);

      if (!order.sandboxPayment && order.checkoutUrl && order.checkoutUrl.startsWith('http')) {
        window.location.href = order.checkoutUrl;
      } else {
        navigate(`/pedidos?sandboxOrder=${order.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível finalizar o pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Carrinho">
      <div
        className="fixed inset-0 bg-inverse/75"
        onClick={() => setDrawerOpen(false)}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-transparent bg-surface shadow-drawer">
        <div className="flex items-center justify-between border-b border-inverse-border bg-inverse px-5 py-4 text-ink-inverse">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-gold-onDark" />
            <h2 className="font-heading tabular-nums text-2xl font-bold">
              Seu Carrinho ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-lg p-1.5 text-ink-inverse-muted transition-[transform,color,background-color] duration-150 ease-out hover:bg-inverse-elevated hover:text-ink-inverse enabled:active:scale-[0.96]"
            aria-label="Fechar carrinho"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="mb-3 h-9 w-9 text-ink-muted" />
              <p className="text-base font-semibold text-ink-primary">Seu carrinho está vazio</p>
              <p className="mt-1 max-w-xs text-pretty text-sm text-ink-muted">
                Adicione produtos oficiais da Metralha ou pacotes do Intermed 2026.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const unitPrice = isMember ? item.memberPriceCents : item.priceCents;
                const isPhoto = Boolean(item.imageUrl?.startsWith('/products/'));
                return (
                  <div
                    key={item.key}
                    className="flex gap-3 rounded-[14px] border border-line-subtle bg-surface p-3"
                  >
                    <img
                      src={item.imageUrl || '/logo-metralha.png'}
                      alt={item.productName}
                      className={`h-16 w-16 shrink-0 rounded-[8px] bg-subtle ${
                        isPhoto
                          ? 'object-cover outline outline-1 -outline-offset-1 outline-black/10'
                          : 'object-contain p-1.5'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-ink-primary">
                            {item.productName}
                          </h3>
                          <p className="text-xs font-medium text-ink-muted">{item.variantLabel}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.key)}
                          className="rounded p-1 text-ink-muted transition-[color] duration-150 hover:text-accent-text"
                          aria-label="Remover item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {item.metadataJson && (
                        <p className="mt-1 truncate text-[11px] font-medium text-ink-secondary">
                          Dados de delegação anexados
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-lg border border-line-input bg-surface">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.key, item.quantity - 1)}
                            className="p-1.5 text-ink-secondary transition-[background-color] duration-150 hover:bg-subtle"
                            aria-label="Diminuir quantidade"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="tabular-nums min-w-7 text-center text-xs font-bold text-ink-primary">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.key, item.quantity + 1)}
                            className="p-1.5 text-ink-secondary transition-[background-color] duration-150 hover:bg-subtle"
                            aria-label="Aumentar quantidade"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="text-right">
                          <span className="tabular-nums text-sm font-bold text-ink-primary">
                            {formatBRL(unitPrice * item.quantity)}
                          </span>
                          {isMember && item.memberPriceCents < item.priceCents && (
                            <span className="block text-[11px] font-medium text-status-success-text">
                              Desconto de sócio aplicado
                            </span>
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

        {items.length > 0 && (
          <div className="border-t border-line-subtle bg-canvas p-5">
            {!isMember && potentialSavings > 0 && (
              <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-line-subtle bg-status-warning-bg px-3 py-2 text-xs text-status-warning-text">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Crown className="h-4 w-4 shrink-0" />
                  Sócio Metralha economiza {formatBRL(potentialSavings)} neste pedido
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate('/associacao');
                  }}
                  className="shrink-0 font-bold text-accent-text underline"
                >
                  Ver planos
                </button>
              </div>
            )}

            {error && (
              <div className="mb-3 rounded-lg bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger-text">
                {error}
              </div>
            )}

            {/* Cupom de desconto */}
            <div className="mb-4">
              {appliedCoupon ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-status-success-bg px-3 py-2 text-xs text-status-success-text">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Tag className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Cupom <strong className="font-mono">{appliedCoupon.code}</strong> (-
                      {formatBRL(appliedCoupon.discountCents)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput('');
                      setCouponError(null);
                    }}
                    className="font-bold underline"
                  >
                    Remover
                  </button>
                </div>
              ) : (
                <div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Cupom (ex: CALOURO2026)"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        setCouponError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyCoupon();
                        }
                      }}
                      className="flex-1 rounded-lg border border-line-input bg-surface px-3 py-2 font-mono text-xs font-semibold uppercase text-ink-primary focus:border-ink-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={couponLoading || !couponInput.trim()}
                      onClick={handleApplyCoupon}
                      className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold uppercase text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {couponLoading ? '...' : 'Aplicar'}
                    </button>
                  </div>
                  {couponError && (
                    <p className="mt-1.5 text-[11px] font-medium text-status-danger-text">
                      {couponError}
                    </p>
                  )}
                </div>
              )}
            </div>

            {discountCents > 0 && (
              <div className="mb-1.5 flex items-center justify-between text-xs text-ink-muted">
                <span>Subtotal</span>
                <span className="tabular-nums line-through">{formatBRL(subtotalCents)}</span>
              </div>
            )}

            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-medium text-ink-secondary">Total do pedido</span>
              <span className="font-heading tabular-nums text-2xl font-extrabold text-ink-primary">
                {formatBRL(effectiveTotal)}
              </span>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleCheckout}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent-solid px-5 py-3.5 text-sm font-bold uppercase tracking-wide text-ink-inverse transition-[transform,background-color] duration-150 ease-out hover:bg-accent-hover enabled:active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CreditCard className="h-4 w-4" />
              {submitting
                ? 'Reservando estoque...'
                : user
                  ? 'Finalizar com PagBank'
                  : 'Entrar para finalizar'}
            </button>
            <p className="mt-2 text-center text-[11px] text-ink-muted">
              Estoque reservado por 15 minutos durante o checkout PagBank (Pix ou cartão).
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
