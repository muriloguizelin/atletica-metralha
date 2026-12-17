import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Crown, Flame, ShoppingBag } from 'lucide-react';
import { apiFetch, formatBRL } from '../lib/api';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { MembershipPlan, Product } from '../types';

export function HomePage() {
  const { get } = useSiteSettings();
  const [featured, setFeatured] = useState<Product[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);

  useEffect(() => {
    apiFetch<Product[]>('/api/catalog/products')
      .then((list) => setFeatured(list.filter((p) => p.featured).slice(0, 4)))
      .catch(() => {});
    apiFetch<MembershipPlan[]>('/api/memberships/plans')
      .then(setPlans)
      .catch(() => {});
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="hero-stage border-b border-inverse-border text-ink-inverse">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-7">
            <h1 className="font-heading text-balance text-5xl font-extrabold uppercase leading-[0.96] tracking-tight sm:text-6xl lg:text-7xl">
              {get('hero_title')}{' '}
              <span className="text-gold-onDark">{get('hero_title_highlight')}</span>
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-ink-inverse-muted sm:text-lg">
              {get('hero_description')}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/loja"
                className="inline-flex items-center gap-2 rounded-lg bg-accent-solid px-6 py-3.5 text-sm font-bold uppercase tracking-wide text-ink-inverse transition-[transform,background-color] duration-150 ease-out hover:bg-accent-hover active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-onDark focus-visible:ring-offset-2 focus-visible:ring-offset-inverse"
              >
                <ShoppingBag className="h-4 w-4" />
                {get('hero_cta_primary')}
              </Link>
              <Link
                to="/intermed"
                className="inline-flex items-center gap-2 rounded-lg border border-inverse-border bg-inverse-elevated px-5 py-3.5 text-sm font-bold uppercase tracking-wide text-gold-onDark transition-[transform,border-color] duration-150 ease-out hover:border-gold-onDark/70 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-onDark"
              >
                <Flame className="h-4 w-4" />
                {get('hero_cta_secondary')}
              </Link>
              <Link
                to="/associacao"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-ink-inverse-muted underline-offset-4 transition-[color] duration-150 hover:text-ink-inverse hover:underline"
              >
                Planos de sócio
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <dl className="mt-10 grid gap-6 border-t border-inverse-border pt-6 sm:grid-cols-2 sm:max-w-lg">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-gold-onDark">
                  Checkout PagBank
                </dt>
                <dd className="mt-1 text-sm text-ink-inverse-muted">
                  Pix instantâneo, cartão de crédito, débito e boleto com confirmação automática.
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-gold-onDark">
                  Reserva de 15 minutos
                </dt>
                <dd className="mt-1 text-sm text-ink-inverse-muted">
                  Estoque e vaga no lote travados no servidor enquanto você conclui o pagamento.
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex justify-center lg:col-span-5 lg:justify-end">
            <div className="w-full max-w-sm rounded-xl border border-inverse-border bg-inverse-elevated p-8 text-center">
              <img
                src={get('logo_url') || '/logo-metralha.png'}
                alt={get('brand_name')}
                className="mx-auto h-56 w-56 object-contain sm:h-64 sm:w-64"
              />
              <div className="mt-6 border-t border-inverse-border pt-4">
                <p className="font-heading text-xl font-bold text-ink-inverse">
                  {get('hero_badge')}
                </p>
                <p className="mt-0.5 text-xs text-ink-inverse-muted">
                  {get('hero_crest_caption')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Destaques */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line-subtle pb-5">
          <h2 className="font-heading text-balance text-4xl font-extrabold uppercase text-ink-primary">
            Destaques da Loja e Delegação 2026
          </h2>
          <Link
            to="/loja"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-accent-text transition-[color] duration-150 hover:text-accent-hover"
          >
            Ver catálogo completo
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((product) => {
            const isPhoto = Boolean(product.imageUrl?.startsWith('/products/'));
            return (
              <Link
                key={product.id}
                to={product.type === 'INTERMED_PACKAGE' ? '/intermed' : '/loja'}
                className="group flex flex-col overflow-hidden rounded-xl border border-transparent bg-surface shadow-surface transition-[transform,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:shadow-elevated"
              >
                <div className="relative flex h-56 items-center justify-center overflow-hidden bg-inverse">
                  <img
                    src={product.imageUrl || '/logo-metralha.png'}
                    alt={product.name}
                    className={
                      isPhoto
                        ? 'h-full w-full object-cover outline outline-1 -outline-offset-1 outline-white/10 transition-[transform] duration-300 ease-out motion-safe:group-hover:scale-[1.03]'
                        : 'h-32 w-32 object-contain p-2'
                    }
                  />
                  <span className="absolute left-3 top-3 rounded-md bg-inverse px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-onDark">
                    {product.category}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-base font-bold text-ink-primary transition-[color] duration-150 group-hover:text-accent-text">
                    {product.name}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 flex-1 text-pretty text-xs leading-relaxed text-ink-secondary">
                    {product.description}
                  </p>
                  <div className="mt-4 flex items-baseline justify-between border-t border-line-subtle pt-3">
                    <div>
                      <span className="block text-[11px] text-ink-muted">Não sócio</span>
                      <span className="tabular-nums text-sm font-bold text-ink-secondary">
                        {formatBRL(product.priceCents)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[11px] font-semibold text-accent-text">
                        Sócio Metralha
                      </span>
                      <span className="font-heading tabular-nums text-xl font-extrabold text-ink-primary">
                        {formatBRL(product.memberPriceCents)}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Banner Sócio */}
      <section className="border-t border-inverse-border bg-inverse py-16 text-ink-inverse">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="font-heading text-balance text-4xl font-extrabold uppercase leading-tight sm:text-5xl">
                Seja Sócio Metralha e pague menos no Intermed
              </h2>
              <p className="mt-4 text-pretty text-sm leading-relaxed text-ink-inverse-muted">
                Ao ativar sua associação, o desconto entra automaticamente no servidor em todos os
                produtos da loja e nos pacotes de delegação, logo após a confirmação do PagBank.
              </p>
              <Link
                to="/associacao"
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-gold-solid px-5 py-3 text-sm font-bold uppercase tracking-wide text-inverse transition-[transform,background-color] duration-150 ease-out hover:bg-gold-hover active:scale-[0.96]"
              >
                Conhecer planos de sócio
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className="flex flex-col rounded-xl border border-inverse-border bg-inverse-elevated p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="tabular-nums text-xs font-bold uppercase tracking-wider text-gold-onDark">
                      {plan.durationDays} dias
                    </span>
                    <Crown className="h-4 w-4 text-gold-onDark" />
                  </div>
                  <h3 className="font-heading mt-2 text-2xl font-extrabold uppercase text-ink-inverse">
                    {plan.name}
                  </h3>
                  <p className="font-heading tabular-nums mt-3 text-4xl font-extrabold text-gold-onDark">
                    {formatBRL(plan.priceCents)}
                  </p>
                  <ul className="mt-4 flex-1 space-y-2 text-xs text-ink-inverse-muted">
                    {plan.benefits.slice(0, 4).map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-onDark" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/associacao"
                    className="mt-5 block rounded-lg border border-inverse-border bg-inverse py-2.5 text-center text-xs font-bold uppercase tracking-wider text-ink-inverse transition-[transform,border-color,background-color] duration-150 ease-out hover:border-accent-solid hover:bg-accent-solid active:scale-[0.96]"
                  >
                    Assinar agora
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
