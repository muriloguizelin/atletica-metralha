import { Link } from 'react-router-dom';
import { useSiteSettings } from '../context/SiteSettingsContext';

export function Footer() {
  const { get } = useSiteSettings();
  return (
    <footer className="border-t border-inverse-border bg-inverse text-ink-inverse-muted">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-12 lg:px-8">
        <div className="md:col-span-5">
          <div className="flex items-center gap-3">
            <img
              src={get('logo_url') || '/logo-metralha.png'}
              alt={get('brand_name')}
              className="h-11 w-11 rounded-full bg-surface object-contain p-0.5"
            />
            <div>
              <h2 className="font-heading text-2xl font-extrabold text-ink-inverse">
                {get('brand_name')}
              </h2>
              <p className="text-xs font-medium text-gold-onDark">
                {get('brand_subtitle')}
              </p>
            </div>
          </div>
          <p className="mt-4 max-w-md text-pretty text-sm leading-relaxed text-ink-inverse-muted">
            {get('footer_about')}
          </p>
          {(get('contact_instagram') || get('contact_email') || get('contact_whatsapp')) && (
            <p className="mt-3 text-xs text-ink-inverse-muted">
              {[get('contact_instagram'), get('contact_whatsapp'), get('contact_email')]
                .filter(Boolean)
                .join(' • ')}
            </p>
          )}
        </div>

        <div className="md:col-span-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gold-onDark">Navegação</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link to="/loja" className="transition-[color] duration-150 hover:text-ink-inverse">
                Loja Oficial
              </Link>
            </li>
            <li>
              <Link to="/intermed" className="transition-[color] duration-150 hover:text-ink-inverse">
                Pacotes Intermed 2026
              </Link>
            </li>
            <li>
              <Link to="/associacao" className="transition-[color] duration-150 hover:text-ink-inverse">
                Programa Sócio Metralha
              </Link>
            </li>
            <li>
              <Link to="/pedidos" className="transition-[color] duration-150 hover:text-ink-inverse">
                Acompanhar Pedidos
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gold-onDark">
            Pagamentos e Segurança
          </h3>
          <p className="mt-3 text-pretty text-sm leading-relaxed text-ink-inverse-muted">
            {get('footer_payment_note')}
          </p>
          <p className="mt-4 text-xs text-ink-inverse-muted">
            © {new Date().getFullYear()} A.A.A.P.H.K. • Medicina UFMT. Todos os direitos reservados.
          </p>
        </div>
      </div>
    </footer>
  );
}
