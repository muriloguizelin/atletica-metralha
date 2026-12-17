import { useEffect, useState } from 'react';
import { ShieldAlert, ShoppingBag, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { apiFetch, formatBRL } from '../lib/api';
import { Product, ProductVariant } from '../types';

export function IntermedPage() {
  const { user } = useAuth();
  const { addItem } = useCart();
  const { get } = useSiteSettings();
  const [packages, setPackages] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVariants, setSelectedVariants] = useState<Record<number, number>>({});
  const [modalTarget, setModalTarget] = useState<{ product: Product; variant: ProductVariant } | null>(
    null
  );
  const [kitSize, setKitSize] = useState('M');
  const [semester, setSemester] = useState('');
  const [rgDoc, setRgDoc] = useState('');
  const [allergies, setAllergies] = useState('');

  useEffect(() => {
    apiFetch<Product[]>('/api/catalog/intermed')
      .then((list) => {
        setPackages(list);
        const defaults: Record<number, number> = {};
        for (const p of list) {
          const openBatch = p.variants.find((v) => v.active && v.stockAvailable > 0) || p.variants[0];
          if (openBatch) defaults[p.id] = openBatch.id;
        }
        setSelectedVariants(defaults);
      })
      .finally(() => setLoading(false));
  }, []);

  const isMember = Boolean(user?.activeMember);

  const openDelegateModal = (product: Product) => {
    const variantId = selectedVariants[product.id];
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant || variant.stockAvailable <= 0) return;
    setRgDoc(user?.rg || '');
    setModalTarget({ product, variant });
  };

  const confirmAddPackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalTarget) return;

    const metadata = JSON.stringify({
      tamanhoKit: kitSize,
      semestre: semester.trim() || 'Não informado',
      rg: rgDoc.trim() || 'Não informado',
      alergiasObservacoes: allergies.trim() || 'Nenhuma',
    });

    addItem({
      itemType: 'PRODUCT_VARIANT',
      referenceId: modalTarget.variant.id,
      productName: modalTarget.product.name,
      variantLabel: `${modalTarget.variant.label} • Kit ${kitSize}`,
      priceCents: modalTarget.variant.priceCents,
      memberPriceCents: modalTarget.variant.memberPriceCents,
      quantity: 1,
      maxStock: modalTarget.variant.stockAvailable,
      imageUrl: modalTarget.product.imageUrl,
      metadataJson: metadata,
    });

    setModalTarget(null);
    setAllergies('');
  };

  return (
    <div>
      <section className="hero-stage border-b border-inverse-border py-14 text-ink-inverse">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h1 className="font-heading text-balance text-5xl font-extrabold uppercase tracking-tight sm:text-6xl">
            {get('intermed_title')}
          </h1>
          <p className="mt-3 max-w-2xl text-pretty text-sm leading-relaxed text-ink-inverse-muted sm:text-base">
            {get('intermed_subtitle')}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {loading ? (
          <div className="grid gap-6 lg:grid-cols-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-80 motion-safe:animate-pulse rounded-xl bg-subtle" />
            ))}
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-2">
            {packages.map((pkg) => {
              const currentBatch =
                pkg.variants.find((v) => v.id === selectedVariants[pkg.id]) || pkg.variants[0];
              const soldPercent = currentBatch
                ? Math.min(
                    100,
                    Math.round(
                      ((currentBatch.stockSold + currentBatch.stockReserved) /
                        Math.max(1, currentBatch.stockTotal)) *
                        100
                    )
                  )
                : 0;
              const soldOut = !currentBatch || currentBatch.stockAvailable <= 0;

              return (
                <div
                  key={pkg.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-transparent bg-surface shadow-surface"
                >
                  <div className="bg-inverse p-6 text-ink-inverse">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-inverse-elevated px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-gold-onDark">
                        {pkg.category}
                      </span>
                      <span className="tabular-nums inline-flex items-center gap-1.5 text-xs font-semibold text-ink-inverse-muted">
                        <Users className="h-4 w-4 text-gold-onDark" />
                        {currentBatch?.stockAvailable ?? 0} vagas livres no lote
                      </span>
                    </div>
                    <h2 className="font-heading mt-3 text-3xl font-extrabold uppercase">
                      {pkg.name}
                    </h2>
                    <p className="mt-2 text-pretty text-sm text-ink-inverse-muted">
                      {pkg.description}
                    </p>
                  </div>

                  <div className="flex flex-1 flex-col p-6">
                    <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                      Escolha o lote
                    </span>
                    <div className="mt-2.5 space-y-2">
                      {pkg.variants.map((batch) => {
                        const selected = currentBatch?.id === batch.id;
                        const exhausted = !batch.active || batch.stockAvailable <= 0;
                        return (
                          <button
                            key={batch.id}
                            type="button"
                            disabled={exhausted}
                            onClick={() =>
                              setSelectedVariants((prev) => ({ ...prev, [pkg.id]: batch.id }))
                            }
                            className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition-[transform,border-color,background-color] duration-150 ease-out enabled:active:scale-[0.96] ${
                              exhausted
                                ? 'cursor-not-allowed border-line-subtle bg-subtle opacity-60'
                                : selected
                                  ? 'border-accent-solid bg-accent-subtle'
                                  : 'border-line-subtle bg-surface hover:border-line-input'
                            }`}
                          >
                            <div>
                              <p className="text-sm font-bold text-ink-primary">{batch.label}</p>
                              <p className="tabular-nums text-xs text-ink-muted">
                                {exhausted
                                  ? 'Lote esgotado'
                                  : `${batch.stockAvailable} de ${batch.stockTotal} vagas disponíveis`}
                              </p>
                            </div>
                            <div className="text-right">
                              <span className="tabular-nums block text-xs text-ink-muted">
                                Normal: {formatBRL(batch.priceCents)}
                              </span>
                              <span className="font-heading tabular-nums text-xl font-extrabold text-accent-text">
                                Sócio: {formatBRL(batch.memberPriceCents)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {currentBatch && (
                      <div className="mt-5">
                        <div className="flex justify-between tabular-nums text-xs font-semibold text-ink-secondary">
                          <span>Ocupação do lote</span>
                          <span>{soldPercent}% preenchido</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-subtle">
                          <div
                            className="h-full rounded-full bg-accent-solid transition-[width] duration-300 ease-out"
                            style={{ width: `${soldPercent}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="mt-6 flex items-center justify-between border-t border-line-subtle pt-4">
                      <div>
                        <span className="text-xs text-ink-muted">
                          {isMember ? 'Seu valor (Sócio Ativo)' : 'Valor selecionado'}
                        </span>
                        <p className="font-heading tabular-nums text-3xl font-extrabold text-ink-primary">
                          {formatBRL(
                            isMember
                              ? currentBatch?.memberPriceCents ?? pkg.memberPriceCents
                              : currentBatch?.priceCents ?? pkg.priceCents
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={soldOut}
                        onClick={() => openDelegateModal(pkg)}
                        className="inline-flex items-center gap-2 rounded-lg bg-accent-solid px-5 py-3 text-xs font-bold uppercase tracking-wider text-ink-inverse transition-[transform,background-color] duration-150 ease-out hover:bg-accent-hover enabled:active:scale-[0.96] disabled:cursor-not-allowed disabled:bg-subtle disabled:text-ink-muted"
                      >
                        <ShoppingBag className="h-4 w-4" />
                        {soldOut ? 'Esgotado' : 'Reservar vaga'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Dados do Delegado */}
      {modalTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Ficha da Delegação"
        >
          <div
            className="fixed inset-0 bg-inverse/75"
            onClick={() => setModalTarget(null)}
          />
          <form
            onSubmit={confirmAddPackage}
            className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-xl border border-transparent bg-surface p-6 shadow-elevated"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
                  Ficha da Delegação: {modalTarget.product.name}
                </h3>
                <p className="text-xs font-medium text-ink-muted">{modalTarget.variant.label}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                className="rounded-lg p-1.5 text-ink-muted transition-[background-color,color] duration-150 hover:bg-subtle hover:text-ink-primary"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-ink-secondary">
                    Tamanho do Abadá / Kit
                  </label>
                  <select
                    value={kitSize}
                    onChange={(e) => setKitSize(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-line-input bg-surface px-3 py-2.5 text-sm font-medium text-ink-primary focus:border-ink-primary focus:outline-none"
                  >
                    {['PP', 'P', 'M', 'G', 'GG', 'XG'].map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-ink-secondary">
                    Turma / Semestre
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: 5º semestre / Med 82"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-line-input bg-surface px-3 py-2.5 text-sm text-ink-primary focus:border-ink-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  RG (obrigatório para alojamento e festas)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Número do RG + órgão emissor"
                  value={rgDoc}
                  onChange={(e) => setRgDoc(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-line-input bg-surface px-3 py-2.5 text-sm text-ink-primary focus:border-ink-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  Alergias / Restrições / Observações médicas
                </label>
                <textarea
                  rows={2}
                  placeholder="Opcional: informe alergias medicamentosas ou alimentares"
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary focus:border-ink-primary focus:outline-none"
                />
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-status-warning-bg p-3 text-xs text-status-warning-text">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                Esses dados ficam vinculados ao seu pedido e disponíveis para a diretoria na lista
                oficial de embarque e retirada de kit.
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                className="rounded-lg border border-line-input px-4 py-2.5 text-xs font-bold uppercase text-ink-secondary transition-[transform,background-color] duration-150 ease-out hover:bg-subtle enabled:active:scale-[0.96]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-accent-solid px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-ink-inverse transition-[transform,background-color] duration-150 ease-out hover:bg-accent-hover enabled:active:scale-[0.96]"
              >
                Adicionar pacote ao carrinho
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
