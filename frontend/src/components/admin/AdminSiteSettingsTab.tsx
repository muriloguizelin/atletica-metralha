import { useEffect, useState } from 'react';
import { Globe, Megaphone, Save, Upload } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { SiteSettingsMap, useSiteSettings } from '../../context/SiteSettingsContext';

export function AdminSiteSettingsTab({ onNotify }: { onNotify: (msg: string) => void }) {
  const { settings, applySettings } = useSiteSettings();
  const [form, setForm] = useState<SiteSettingsMap>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const setField = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<{ url: string }>('/api/admin/uploads', {
        method: 'POST',
        body: fd,
      });
      setField('logo_url', res.url);
      onNotify('Logo enviada! Clique em "Salvar Alterações do Site" para publicar.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao enviar logo.');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await apiFetch<SiteSettingsMap>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      applySettings(saved);
      onNotify('Configurações do site salvas e aplicadas em tempo real!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar configurações.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none';
  const labelClass = 'block text-xs font-bold uppercase text-slate-600';

  return (
    <form onSubmit={handleSave} className="mt-6 space-y-6">
      {/* Barra de aviso no topo */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="font-heading text-xl font-extrabold uppercase text-ink-primary">
                Barra de Aviso no Topo do Site
              </h3>
              <p className="text-xs text-slate-500">
                Ideal para avisar abertura de lote, prazo de pedido ou recados urgentes.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800">
            <input
              type="checkbox"
              checked={form.announcement_enabled === 'true'}
              onChange={(e) => setField('announcement_enabled', e.target.checked ? 'true' : 'false')}
              className="h-4 w-4 accent-emerald-600"
            />
            Exibir barra no topo
          </label>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className={labelClass}>Texto do Aviso</label>
            <input
              value={form.announcement_text || ''}
              onChange={(e) => setField('announcement_text', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Link ao clicar (ex: /intermed ou /loja)</label>
            <input
              value={form.announcement_link || ''}
              onChange={(e) => setField('announcement_link', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {/* Identidade & SEO */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
          <Globe className="h-5 w-5 text-emerald-600" />
          <h3 className="font-heading text-xl font-extrabold uppercase text-ink-primary">
            Identidade, Logo e Título da Aba
          </h3>
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-12">
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 lg:col-span-3">
            <img
              src={form.logo_url || '/logo-metralha.png'}
              alt="Logo"
              className="h-24 w-24 rounded-full bg-white object-contain p-1 shadow"
            />
            <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold uppercase text-white hover:bg-emerald-700">
              <Upload className="h-3.5 w-3.5" />
              {uploadingLogo ? 'Enviando...' : 'Trocar Logo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-9">
            <div>
              <label className={labelClass}>Nome da Marca (Cabeçalho)</label>
              <input
                value={form.brand_name || ''}
                onChange={(e) => setField('brand_name', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Subtítulo da Marca</label>
              <input
                value={form.brand_subtitle || ''}
                onChange={(e) => setField('brand_subtitle', e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Título da Página (Aba do Navegador)</label>
              <input
                value={form.page_title || ''}
                onChange={(e) => setField('page_title', e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Hero da Home */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="font-heading border-b border-slate-100 pb-3 text-xl font-extrabold uppercase text-ink-primary">
          Página Inicial (Banner Principal)
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Título Principal (Parte 1)</label>
            <input
              value={form.hero_title || ''}
              onChange={(e) => setField('hero_title', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Título em Destaque Dourado (Parte 2)</label>
            <input
              value={form.hero_title_highlight || ''}
              onChange={(e) => setField('hero_title_highlight', e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Texto de Apresentação</label>
            <textarea
              rows={2}
              value={form.hero_description || ''}
              onChange={(e) => setField('hero_description', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Texto do Botão Principal</label>
            <input
              value={form.hero_cta_primary || ''}
              onChange={(e) => setField('hero_cta_primary', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Texto do Botão Secundário</label>
            <input
              value={form.hero_cta_secondary || ''}
              onChange={(e) => setField('hero_cta_secondary', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Título sob o Escudo</label>
            <input
              value={form.hero_badge || ''}
              onChange={(e) => setField('hero_badge', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Legenda sob o Escudo</label>
            <input
              value={form.hero_crest_caption || ''}
              onChange={(e) => setField('hero_crest_caption', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {/* Textos das Páginas Internas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="font-heading border-b border-slate-100 pb-3 text-xl font-extrabold uppercase text-ink-primary">
          Títulos das Páginas (Loja, Intermed e Associação)
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Título da Loja</label>
            <input
              value={form.store_title || ''}
              onChange={(e) => setField('store_title', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Selo acima do Título da Loja</label>
            <input
              value={form.store_badge || ''}
              onChange={(e) => setField('store_badge', e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Subtítulo da Loja</label>
            <input
              value={form.store_subtitle || ''}
              onChange={(e) => setField('store_subtitle', e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Título da Página Intermed</label>
            <input
              value={form.intermed_title || ''}
              onChange={(e) => setField('intermed_title', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Título da Página Seja Sócio</label>
            <input
              value={form.membership_title || ''}
              onChange={(e) => setField('membership_title', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Subtítulo do Intermed</label>
            <textarea
              rows={2}
              value={form.intermed_subtitle || ''}
              onChange={(e) => setField('intermed_subtitle', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Subtítulo do Seja Sócio</label>
            <textarea
              rows={2}
              value={form.membership_subtitle || ''}
              onChange={(e) => setField('membership_subtitle', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {/* Rodapé e Contatos */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="font-heading border-b border-slate-100 pb-3 text-xl font-extrabold uppercase text-ink-primary">
          Rodapé & Contatos da Diretoria
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className={labelClass}>Instagram</label>
            <input
              placeholder="@atleticametralha"
              value={form.contact_instagram || ''}
              onChange={(e) => setField('contact_instagram', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>WhatsApp</label>
            <input
              placeholder="(65) 99999-9999"
              value={form.contact_whatsapp || ''}
              onChange={(e) => setField('contact_whatsapp', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>E-mail</label>
            <input
              value={form.contact_email || ''}
              onChange={(e) => setField('contact_email', e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Chave Pix Oficial (exibida nos links de parcelamento)</label>
            <input
              placeholder="CNPJ, e-mail, telefone ou chave aleatória Pix"
              value={form.pix_key || ''}
              onChange={(e) => setField('pix_key', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Favorecido Pix (Nome/Banco)</label>
            <input
              placeholder="Ex: A.A.A.P.H.K. Metralha — Banco Inter"
              value={form.pix_recipient || ''}
              onChange={(e) => setField('pix_recipient', e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-3">
            <label className={labelClass}>Texto Institucional do Rodapé</label>
            <textarea
              rows={2}
              value={form.footer_about || ''}
              onChange={(e) => setField('footer_about', e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-3">
            <label className={labelClass}>Aviso de Pagamento no Rodapé</label>
            <textarea
              rows={2}
              value={form.footer_payment_note || ''}
              onChange={(e) => setField('footer_payment_note', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold uppercase tracking-wider text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Salvando...' : 'Salvar Todas as Alterações do Site'}
        </button>
      </div>
    </form>
  );
}
