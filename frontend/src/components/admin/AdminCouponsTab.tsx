import { useCallback, useEffect, useState } from 'react';
import { Plus, Power, Tag, Trash2 } from 'lucide-react';
import { apiFetch, formatBRL, formatDateTime, parsePriceToCents, sanitizePriceInput } from '../../lib/api';
import { Coupon, CouponDiscountType } from '../../types';
import { useTableFilter } from '../../hooks/useTableFilter';
import { TableToolbar } from '../ui/TableToolbar';
import { PaginationBar } from '../ui/PaginationBar';

interface Props {
  onNotify: (msg: string) => void;
}

export function AdminCouponsTab({ onNotify }: Props) {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<CouponDiscountType>('PERCENT');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrderReais, setMinOrderReais] = useState('0.00');
  const [maxUses, setMaxUses] = useState('');
  const [expiresAtDate, setExpiresAtDate] = useState('');

  const couponsTable = useTableFilter<Coupon>({
    items: coupons,
    getSearchValues: (c) => [c.code, c.description],
    filterPredicate: (c, f) => {
      if (f === 'ACTIVE') return c.active;
      if (f === 'INACTIVE') return !c.active;
      return true;
    },
    initialPageSize: 10,
  });

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const list = await apiFetch<Coupon[]>('/api/admin/coupons');
      setCoupons(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const numericValue =
        discountType === 'PERCENT'
          ? Math.round(Number(discountValue))
          : parsePriceToCents(discountValue);

      if (!numericValue || numericValue <= 0) {
        onNotify('Informe um valor de desconto válido.');
        return;
      }

      const minOrderCents = minOrderReais.trim() ? parsePriceToCents(minOrderReais) : 0;
      const parsedMaxUses = maxUses.trim() ? Number(maxUses) : null;
      const expiresAt = expiresAtDate ? new Date(`${expiresAtDate}T23:59:59-03:00`).toISOString() : null;

      const created = await apiFetch<Coupon>('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          description: description.trim(),
          discountType,
          discountValue: numericValue,
          minOrderCents,
          maxUses: parsedMaxUses,
          expiresAt,
          active: true,
        }),
      });

      setCoupons((prev) => [created, ...prev]);
      setCode('');
      setDescription('');
      setDiscountValue(discountType === 'PERCENT' ? '10' : '15.00');
      setMinOrderReais('0.00');
      setMaxUses('');
      setExpiresAtDate('');
      onNotify(`Cupom "${created.code}" criado com sucesso!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao criar cupom.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (coupon: Coupon) => {
    try {
      const updated = await apiFetch<Coupon>(`/api/admin/coupons/${coupon.id}/toggle`, {
        method: 'PATCH',
      });
      setCoupons((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      onNotify(`Cupom "${updated.code}" ${updated.active ? 'ativado' : 'desativado'}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao alterar status do cupom.');
    }
  };

  const handleDelete = async (coupon: Coupon) => {
    if (!window.confirm(`Excluir o cupom "${coupon.code}" permanentemente?`)) return;
    try {
      await apiFetch<void>(`/api/admin/coupons/${coupon.id}`, { method: 'DELETE' });
      setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
      onNotify(`Cupom "${coupon.code}" excluído.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao excluir cupom.');
    }
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Formulário de novo cupom */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-surface p-6 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <Tag className="h-5 w-5 text-emerald-600" />
          <h2 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
            Criar Novo Cupom de Desconto
          </h2>
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          Exemplos: <strong className="text-ink-primary">CALOURO2026</strong>,{' '}
          <strong className="text-ink-primary">BATERIA10</strong>,{' '}
          <strong className="text-ink-primary">TURMA82</strong>. O desconto é validado no servidor
          e aplicado no checkout PagBank.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-bold uppercase text-ink-secondary">
              Código do Cupom
            </label>
            <input
              required
              placeholder="Ex: CALOURO2026"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold uppercase text-ink-primary"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase text-ink-secondary">
              Descrição / Campanha
            </label>
            <input
              required
              placeholder="Ex: Desconto de boas-vindas para calouros 2026"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-ink-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-ink-secondary">
              Tipo de Desconto
            </label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setDiscountType('PERCENT');
                  setDiscountValue('10');
                }}
                className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  discountType === 'PERCENT'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-600'
                }`}
              >
                {discountType === 'PERCENT' ? '✓ ' : ''}% Percentual
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiscountType('FIXED_CENTS');
                  setDiscountValue('15.00');
                }}
                className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  discountType === 'FIXED_CENTS'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-600'
                }`}
              >
                {discountType === 'FIXED_CENTS' ? '✓ ' : ''}R$ Fixo
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-ink-secondary">
              {discountType === 'PERCENT' ? 'Desconto (%)' : 'Valor do Desconto (R$)'}
            </label>
            <input
              required
              inputMode="decimal"
              value={discountValue}
              onChange={(e) =>
                setDiscountValue(
                  discountType === 'PERCENT'
                    ? e.target.value.replace(/\D/g, '').slice(0, 2)
                    : sanitizePriceInput(e.target.value)
                )
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-ink-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-ink-secondary">
              Pedido Mínimo (R$)
            </label>
            <input
              inputMode="decimal"
              placeholder="0.00"
              value={minOrderReais}
              onChange={(e) => setMinOrderReais(sanitizePriceInput(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-ink-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-ink-secondary">
              Limite de Usos (opcional)
            </label>
            <input
              type="number"
              min={1}
              placeholder="Ilimitado"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-ink-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-ink-secondary">
              Validade até (opcional)
            </label>
            <input
              type="date"
              value={expiresAtDate}
              onChange={(e) => setExpiresAtDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-ink-primary"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow transition hover:bg-emerald-700 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {creating ? 'Criando...' : 'Criar Cupom'}
            </button>
          </div>
        </div>
      </form>

      {/* Lista de cupons */}
      <TableToolbar
        query={couponsTable.query}
        onQueryChange={couponsTable.setQuery}
        placeholder="Buscar cupom por código ou descrição..."
        totalFiltered={couponsTable.totalFiltered}
        totalItems={coupons.length}
        filterValue={couponsTable.filterValue}
        onFilterChange={couponsTable.setFilterValue}
        filterOptions={[
          { value: 'ALL', label: 'Todos' },
          { value: 'ACTIVE', label: 'Ativos' },
          { value: 'INACTIVE', label: 'Inativos' },
        ]}
      />

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-surface shadow-sm">
        {loading ? (
          <div className="h-40 motion-safe:animate-pulse bg-subtle" />
        ) : (
          <>
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-canvas text-left text-xs font-bold uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Campanha</th>
                  <th className="px-4 py-3">Desconto</th>
                  <th className="px-4 py-3">Usos</th>
                  <th className="px-4 py-3">Validade</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {couponsTable.paginatedItems.map((c) => (
                <tr key={c.id} className="hover:bg-canvas/60">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-sm font-bold text-ink-primary">
                    {c.code}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">
                    <p className="font-medium text-ink-primary">{c.description}</p>
                    {c.minOrderCents > 0 && (
                      <p className="text-[11px] text-ink-muted">
                        Mínimo: {formatBRL(c.minOrderCents)}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums font-bold text-emerald-700">
                    {c.discountType === 'PERCENT'
                      ? `${c.discountValue}% OFF`
                      : `${formatBRL(c.discountValue)} OFF`}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums text-xs font-semibold text-ink-secondary">
                    {c.usedCount} / {c.maxUses ?? '∞'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums text-xs text-ink-muted">
                    {c.expiresAt ? formatDateTime(c.expiresAt) : 'Sem prazo'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        c.active
                          ? 'bg-status-success-bg text-status-success-text'
                          : 'bg-subtle text-ink-muted'
                      }`}
                    >
                      {c.active ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggle(c)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                          c.active
                            ? 'border-slate-300 bg-white text-slate-600 hover:bg-subtle'
                            : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                        title={c.active ? 'Desativar cupom' : 'Ativar cupom'}
                      >
                        <Power className="h-3.5 w-3.5" />
                        {c.active ? 'Desativar' : 'Ativar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:border-accent-solid hover:text-accent-text"
                        title="Excluir cupom"
                        aria-label={`Excluir cupom ${c.code}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
                {couponsTable.paginatedItems.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-ink-muted">
                      Nenhum cupom encontrado para esta busca.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <PaginationBar
              page={couponsTable.page}
              totalPages={couponsTable.totalPages}
              pageSize={couponsTable.pageSize}
              totalFiltered={couponsTable.totalFiltered}
              startItem={couponsTable.startItem}
              endItem={couponsTable.endItem}
              onPageChange={couponsTable.setPage}
              onPageSizeChange={couponsTable.setPageSize}
            />
          </>
        )}
      </div>
    </div>
  );
}
