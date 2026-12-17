import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Crown, Expand, Package, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { apiFetch, formatBRL } from '../lib/api';
import { Product, ProductVariant } from '../types';

function splitVariantLabel(label: string): { group: string; size: string } | null {
  const idx = label.indexOf(' - ');
  if (idx <= 0) return null;
  return {
    group: label.slice(0, idx).trim(),
    size: label.slice(idx + 3).trim(),
  };
}

function getProductGroups(product: Product): string[] {
  const groups: string[] = [];
  for (const v of product.variants) {
    const parsed = splitVariantLabel(v.label);
    if (!parsed) return [];
    if (!groups.includes(parsed.group)) {
      groups.push(parsed.group);
    }
  }
  return groups;
}

function getProductPhotos(product: Product): string[] {
  const urls: string[] = [];
  if (product.imageUrl && product.imageUrl.trim()) {
    urls.push(product.imageUrl.trim());
  }
  for (const img of product.images || []) {
    if (img.imageUrl && img.imageUrl.trim() && !urls.includes(img.imageUrl.trim())) {
      urls.push(img.imageUrl.trim());
    }
  }
  return urls.length > 0 ? urls : ['/logo-metralha.png'];
}

export function StorePage() {
  const { user } = useAuth();
  const { addItem } = useCart();
  const { get } = useSiteSettings();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<string>('Todos');
  const [selectedVariant, setSelectedVariant] = useState<Record<number, number>>({});
  const [photoIndex, setPhotoIndex] = useState<Record<number, number>>({});
  const [galleryModal, setGalleryModal] = useState<{ product: Product; index: number } | null>(
    null
  );
  const [addedProductId, setAddedProductId] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<Product[]>('/api/catalog/products?type=MERCH')
      .then((list) => {
        setProducts(list);
        const defaults: Record<number, number> = {};
        for (const p of list) {
          const firstAvailable =
            p.variants.find((v) => v.active && v.stockAvailable > 0) || p.variants[0];
          if (firstAvailable) defaults[p.id] = firstAvailable.id;
        }
        setSelectedVariant(defaults);
      })
      .finally(() => setLoading(false));
  }, []);

  const categories = ['Todos', ...Array.from(new Set(products.map((p) => p.category)))];
  const visible = category === 'Todos' ? products : products.filter((p) => p.category === category);
  const isMember = Boolean(user?.activeMember);

  const handleSelectGroup = (product: Product, group: string) => {
    const inGroup = product.variants.filter((v) => splitVariantLabel(v.label)?.group === group);
    const currentVar = product.variants.find((v) => v.id === selectedVariant[product.id]);
    const currentSize = currentVar ? splitVariantLabel(currentVar.label)?.size : null;

    const sameSize =
      inGroup.find(
        (v) =>
          splitVariantLabel(v.label)?.size === currentSize && v.active && v.stockAvailable > 0
      ) ||
      inGroup.find((v) => v.active && v.stockAvailable > 0) ||
      inGroup[0];

    if (sameSize) {
      setSelectedVariant((prev) => ({ ...prev, [product.id]: sameSize.id }));
    }
  };

  const handleAdd = (product: Product) => {
    const variantId = selectedVariant[product.id];
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant || variant.stockAvailable <= 0) return;

    addItem({
      itemType: 'PRODUCT_VARIANT',
      referenceId: variant.id,
      productName: product.name,
      variantLabel: variant.label,
      priceCents: variant.priceCents,
      memberPriceCents: variant.memberPriceCents,
      quantity: 1,
      maxStock: variant.stockAvailable,
      imageUrl: product.imageUrl,
    });

    setAddedProductId(product.id);
    setTimeout(() => setAddedProductId(null), 1500);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-accent-text">
            {get('store_badge')}
          </span>
          <h1 className="font-heading mt-1 text-4xl font-extrabold uppercase text-ink-primary sm:text-5xl">
            {get('store_title')}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{get('store_subtitle')}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                category === cat
                  ? 'bg-emerald-600 text-white shadow'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-600'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {isMember && (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-gold-solid/50 bg-gold-subtle px-4 py-3 text-sm font-semibold text-ink-primary">
          <Crown className="h-5 w-5 text-gold-solid" />
          Você é Sócio Metralha ativo! Os preços promocionais de associado já estão destacados para
          você.
        </div>
      )}

      {loading ? (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-96 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((product) => {
            const currentVar: ProductVariant | undefined =
              product.variants.find((v) => v.id === selectedVariant[product.id]) ||
              product.variants[0];
            const outOfStock = !currentVar || currentVar.stockAvailable <= 0;

            const groups = getProductGroups(product);
            const hasTwoStep = groups.length > 0;
            const currentGroup =
              (currentVar && splitVariantLabel(currentVar.label)?.group) || groups[0] || '';
            const variantsForStep = hasTwoStep
              ? product.variants.filter((v) => splitVariantLabel(v.label)?.group === currentGroup)
              : product.variants;

            const photos = getProductPhotos(product);
            const activePhotoIdx = Math.min(photoIndex[product.id] ?? 0, photos.length - 1);
            const activePhotoUrl = photos[activePhotoIdx];
            const isRealPhoto = Boolean(activePhotoUrl && activePhotoUrl !== '/logo-metralha.png');

            return (
              <div
                key={product.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
              >
                <div className="group/photo relative flex h-64 items-center justify-center overflow-hidden bg-gradient-to-br from-inverse-elevated to-inverse">
                  <button
                    type="button"
                    onClick={() => setGalleryModal({ product, index: activePhotoIdx })}
                    className="flex h-full w-full items-center justify-center focus-visible:outline-none"
                    aria-label={`Ampliar fotos de ${product.name}`}
                  >
                    <img
                      src={activePhotoUrl}
                      alt={`${product.name} - foto ${activePhotoIdx + 1}`}
                      className={
                        isRealPhoto
                          ? 'h-full w-full object-cover transition duration-300 group-hover/photo:scale-105'
                          : 'h-36 w-36 object-contain p-4'
                      }
                    />
                  </button>
                  <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-inverse/85 px-3 py-1 text-[11px] font-bold uppercase text-gold-onDark">
                    {product.category}
                  </span>
                  <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-inverse/85 px-2.5 py-1 text-[11px] font-semibold text-ink-inverse">
                    <Package className="h-3 w-3 text-gold-onDark" />
                    {product.totalStockAvailable} disp.
                  </span>

                  {photos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPhotoIndex((prev) => ({
                            ...prev,
                            [product.id]: (activePhotoIdx - 1 + photos.length) % photos.length,
                          }));
                        }}
                        className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-inverse/80 p-1.5 text-ink-inverse transition hover:bg-inverse"
                        aria-label="Foto anterior"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPhotoIndex((prev) => ({
                            ...prev,
                            [product.id]: (activePhotoIdx + 1) % photos.length,
                          }));
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-inverse/80 p-1.5 text-ink-inverse transition hover:bg-inverse"
                        aria-label="Próxima foto"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                      <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-inverse/80 px-2.5 py-1">
                        {photos.map((url, idx) => (
                          <button
                            key={`${url}-${idx}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPhotoIndex((prev) => ({ ...prev, [product.id]: idx }));
                            }}
                            aria-label={`Ver foto ${idx + 1}`}
                            className={`h-1.5 rounded-full transition-all ${
                              idx === activePhotoIdx
                                ? 'w-4 bg-gold-onDark'
                                : 'w-1.5 bg-white/50 hover:bg-white/80'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}

                  {isRealPhoto && (
                    <button
                      type="button"
                      onClick={() => setGalleryModal({ product, index: activePhotoIdx })}
                      className="absolute bottom-2.5 right-2.5 rounded-lg bg-inverse/80 p-1.5 text-ink-inverse opacity-90 transition hover:bg-inverse"
                      title="Ver galeria"
                      aria-label="Abrir galeria em tela cheia"
                    >
                      <Expand className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h2 className="text-lg font-bold text-ink-primary">{product.name}</h2>
                  <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600">
                    {product.description}
                  </p>

                  <div className="mt-4 space-y-3">
                    {hasTwoStep && (
                      <div>
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          1. Variação / Cor
                        </span>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {groups.map((grp) => {
                            const active = currentGroup === grp;
                            const groupHasStock = product.variants.some(
                              (v) =>
                                splitVariantLabel(v.label)?.group === grp &&
                                v.active &&
                                v.stockAvailable > 0
                            );
                            return (
                              <button
                                key={grp}
                                type="button"
                                disabled={!groupHasStock}
                                onClick={() => handleSelectGroup(product, grp)}
                                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                                  !groupHasStock
                                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through'
                                    : active
                                      ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                                      : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-600'
                                }`}
                              >
                                {active ? '✓ ' : ''}
                                {grp}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {hasTwoStep ? '2. Tamanho' : 'Selecione o tamanho'}
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {variantsForStep.map((variant) => {
                          const active = currentVar?.id === variant.id;
                          const soldOut = !variant.active || variant.stockAvailable <= 0;
                          const displayLabel = hasTwoStep
                            ? splitVariantLabel(variant.label)?.size || variant.label
                            : variant.label;
                          return (
                            <button
                              key={variant.id}
                              type="button"
                              disabled={soldOut}
                              onClick={() =>
                                setSelectedVariant((prev) => ({
                                  ...prev,
                                  [product.id]: variant.id,
                                }))
                              }
                              className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                                soldOut
                                  ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through'
                                  : active
                                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-600'
                              }`}
                            >
                              {displayLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {currentVar && (
                      <p className="text-[11px] text-slate-500">
                        Selecionado: <strong className="text-ink-primary">{currentVar.label}</strong>{' '}
                        • Disponível:{' '}
                        <strong className="text-slate-800">{currentVar.stockAvailable} un.</strong>
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-4">
                    <div>
                      <span className="block text-[11px] text-slate-500">Preço normal</span>
                      <span
                        className={`text-sm font-bold ${
                          isMember ? 'text-slate-400 line-through' : 'text-ink-primary'
                        }`}
                      >
                        {formatBRL(currentVar?.priceCents ?? product.priceCents)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[11px] font-bold text-accent-text">
                        Sócio Metralha
                      </span>
                      <span className="font-heading text-2xl font-extrabold text-ink-primary">
                        {formatBRL(currentVar?.memberPriceCents ?? product.memberPriceCents)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => handleAdd(product)}
                    className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold uppercase tracking-wider transition ${
                      outOfStock
                        ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                        : addedProductId === product.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-accent-solid text-white hover:bg-accent-hover'
                    }`}
                  >
                    {addedProductId === product.id ? (
                      <>
                        <Check className="h-4 w-4" />
                        Adicionado ao carrinho
                      </>
                    ) : outOfStock ? (
                      'Esgotado'
                    ) : (
                      <>
                        <ShoppingBag className="h-4 w-4" />
                        Adicionar ao carrinho
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Galeria de Fotos */}
      {galleryModal && (() => {
        const modalPhotos = getProductPhotos(galleryModal.product);
        const safeIdx = Math.min(galleryModal.index, modalPhotos.length - 1);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Galeria de ${galleryModal.product.name}`}
          >
            <div
              className="fixed inset-0 bg-inverse/85"
              onClick={() => setGalleryModal(null)}
            />
            <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-inverse-border bg-inverse text-ink-inverse shadow-elevated">
              <div className="flex items-center justify-between border-b border-inverse-border px-5 py-3.5">
                <div>
                  <h3 className="font-heading text-xl font-extrabold uppercase">
                    {galleryModal.product.name}
                  </h3>
                  <p className="text-xs text-ink-inverse-muted">
                    Foto {safeIdx + 1} de {modalPhotos.length}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGalleryModal(null)}
                  className="rounded-lg p-1.5 text-ink-inverse-muted transition hover:bg-inverse-elevated hover:text-ink-inverse"
                  aria-label="Fechar galeria"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="relative flex h-[420px] items-center justify-center bg-inverse-elevated p-4">
                <img
                  src={modalPhotos[safeIdx]}
                  alt={`${galleryModal.product.name} - foto ${safeIdx + 1}`}
                  className="max-h-full max-w-full rounded-lg object-contain"
                />
                {modalPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setGalleryModal({
                          product: galleryModal.product,
                          index: (safeIdx - 1 + modalPhotos.length) % modalPhotos.length,
                        })
                      }
                      className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-inverse/90 p-2 text-ink-inverse transition hover:bg-accent-solid"
                      aria-label="Foto anterior"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setGalleryModal({
                          product: galleryModal.product,
                          index: (safeIdx + 1) % modalPhotos.length,
                        })
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-inverse/90 p-2 text-ink-inverse transition hover:bg-accent-solid"
                      aria-label="Próxima foto"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}
              </div>

              {modalPhotos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto border-t border-inverse-border bg-inverse p-3">
                  {modalPhotos.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() =>
                        setGalleryModal({ product: galleryModal.product, index: idx })
                      }
                      className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                        idx === safeIdx
                          ? 'border-emerald-500 ring-2 ring-emerald-500/40'
                          : 'border-transparent opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
