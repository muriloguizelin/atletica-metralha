import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ChevronDown, Crown, LogOut, Menu, Package, Receipt, ShieldCheck, ShoppingBag, User, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useSiteSettings } from '../context/SiteSettingsContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const { totalCount, setDrawerOpen } = useCart();
  const { get } = useSiteSettings();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const showBanner = get('announcement_enabled') === 'true' && Boolean(get('announcement_text'));

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap text-sm font-medium transition-[color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-onDark focus-visible:ring-offset-2 focus-visible:ring-offset-inverse rounded ${
      isActive ? 'text-gold-onDark' : 'text-ink-inverse-muted hover:text-ink-inverse'
    }`;

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    setAccountMenuOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-inverse-border bg-inverse">
      {showBanner && (
        <div className="bg-emerald-600 px-4 py-1.5 text-center text-xs font-bold text-white">
          {get('announcement_link') ? (
            <Link to={get('announcement_link')} className="hover:underline">
              {get('announcement_text')}
            </Link>
          ) : (
            <span>{get('announcement_text')}</span>
          )}
        </div>
      )}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-onDark focus-visible:ring-offset-2 focus-visible:ring-offset-inverse"
        >
          <img
            src={get('logo_url') || '/logo-metralha.png'}
            alt={get('brand_name')}
            className="h-10 w-10 shrink-0 rounded-full bg-surface object-contain p-0.5 ring-1 ring-gold-onDark/60"
          />
          <div className="min-w-0">
            <span className="font-heading block truncate text-2xl font-extrabold uppercase leading-none text-ink-inverse">
              {get('brand_name')}
            </span>
            <span className="block truncate text-[11px] font-medium uppercase tracking-[0.14em] text-gold-onDark">
              {get('brand_subtitle')}
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-5 lg:flex xl:gap-6" aria-label="Navegação principal">
          <NavLink to="/" end className={navLinkClass}>
            Início
          </NavLink>
          <NavLink to="/loja" className={navLinkClass}>
            Loja
          </NavLink>
          <NavLink to="/intermed" className={navLinkClass}>
            Intermed
          </NavLink>
          <NavLink to="/eventos" className={navLinkClass}>
            Eventos
          </NavLink>
          <NavLink to="/esportes" className={navLinkClass}>
            Esportes
          </NavLink>
          <NavLink to="/associacao" className={navLinkClass}>
            Seja Sócio
          </NavLink>
          {user?.role === 'ADMIN' && (
            <NavLink to="/diretoria" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-inverse-border bg-inverse-elevated px-2.5 py-1 text-xs font-semibold text-ink-inverse">
                <ShieldCheck className="h-3.5 w-3.5 text-gold-onDark" />
                Diretoria
              </span>
            </NavLink>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="relative inline-flex items-center justify-center rounded-lg border border-inverse-border bg-inverse-elevated p-2.5 text-ink-inverse transition-[transform,border-color,background-color] duration-150 ease-out hover:border-gold-onDark/60 enabled:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-onDark"
            aria-label="Abrir carrinho"
          >
            <ShoppingBag className="h-5 w-5" />
            {totalCount > 0 && (
              <span className="tabular-nums absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-solid px-1 text-[11px] font-bold text-ink-inverse">
                {totalCount}
              </span>
            )}
          </button>

          {user ? (
            <div ref={accountMenuRef} className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-inverse-border bg-inverse-elevated px-3 py-1.5 text-sm text-ink-inverse transition-[border-color] duration-150 ease-out hover:border-gold-onDark/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-onDark"
              >
                <User className="h-4 w-4 shrink-0 text-gold-onDark" />
                <span className="max-w-[110px] truncate font-medium">{user.name.split(' ')[0]}</span>
                {user.activeMember && (
                  <span
                    title={user.activePlanName || 'Sócio Ativo'}
                    className="inline-flex items-center gap-1 rounded bg-gold-solid px-1.5 py-0.5 text-[10px] font-bold uppercase text-inverse"
                  >
                    <Crown className="h-3 w-3" />
                    Sócio
                  </span>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-ink-inverse-muted" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-line-subtle bg-surface py-1.5 text-ink-primary shadow-elevated">
                  <Link
                    to="/pedidos"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-ink-primary hover:bg-canvas"
                  >
                    <Package className="h-4 w-4 text-accent-text" />
                    Meus Pedidos
                  </Link>
                  <Link
                    to="/parcelas"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-ink-primary hover:bg-canvas"
                  >
                    <Receipt className="h-4 w-4 text-emerald-600" />
                    Minhas Parcelas Pix
                  </Link>
                  {user.role === 'ADMIN' && (
                    <Link
                      to="/diretoria"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-ink-primary hover:bg-canvas"
                    >
                      <ShieldCheck className="h-4 w-4 text-gold-solid" />
                      Painel da Diretoria
                    </Link>
                  )}
                  <div className="my-1 border-t border-line-subtle" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs font-semibold text-accent-text hover:bg-status-danger-bg"
                  >
                    <LogOut className="h-4 w-4" />
                    Sair da conta
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/entrar"
              className="hidden whitespace-nowrap rounded-lg bg-accent-solid px-4 py-2 text-sm font-semibold text-ink-inverse transition-[transform,background-color] duration-150 ease-out hover:bg-accent-hover active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-onDark lg:inline-flex"
            >
              Entrar
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg border border-inverse-border p-2 text-ink-inverse transition-[transform] duration-150 ease-out enabled:active:scale-[0.96] lg:hidden"
            aria-label="Abrir menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-inverse-border bg-inverse-elevated px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-3">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Início
            </NavLink>
            <NavLink to="/loja" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Loja Oficial
            </NavLink>
            <NavLink to="/intermed" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Intermed 2026
            </NavLink>
            <NavLink to="/eventos" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Eventos & Ingressos
            </NavLink>
            <NavLink to="/esportes" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Esportes
            </NavLink>
            <NavLink to="/associacao" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Seja Sócio
            </NavLink>
            {user && (
              <>
                <NavLink to="/pedidos" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  Meus Pedidos
                </NavLink>
                <NavLink to="/parcelas" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  Minhas Parcelas Pix
                </NavLink>
              </>
            )}
            {user?.role === 'ADMIN' && (
              <NavLink to="/diretoria" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                Painel da Diretoria
              </NavLink>
            )}
            <div className="mt-2 border-t border-inverse-border pt-3">
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-inverse-border bg-inverse px-4 py-2.5 text-sm font-semibold text-ink-inverse"
                >
                  <LogOut className="h-4 w-4" />
                  Sair ({user.name.split(' ')[0]})
                </button>
              ) : (
                <Link
                  to="/entrar"
                  onClick={() => setMobileOpen(false)}
                  className="block w-full rounded-lg bg-accent-solid px-4 py-2.5 text-center text-sm font-semibold text-ink-inverse"
                >
                  Entrar / Criar conta
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
