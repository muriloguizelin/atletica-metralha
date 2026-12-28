import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

export type SiteSettingsMap = Record<string, string>;

export const DEFAULT_SITE_SETTINGS: SiteSettingsMap = {
  brand_name: 'METRALHA',
  brand_subtitle: 'Medicina UFMT • A.A.A.P.H.K.',
  page_title: 'A.A.A.P.H.K. — Atlética Metralha | Medicina UFMT',
  logo_url: '/logo-metralha.png',
  announcement_enabled: 'false',
  announcement_text: '🔥 Lotes 2026 abertos! Garanta já o seu manto e sua vaga no Intermed.',
  announcement_link: '/intermed',
  hero_badge: 'A.A.A.P.H.K. • Medicina UFMT',
  hero_title: 'A casa oficial da',
  hero_title_highlight: 'Atlética Metralha',
  hero_description:
    'Garanta seu manto oficial, feche seu pacote para o Intermed CO & Pantanal 2026 com reserva de lote em tempo real e torne-se Sócio Metralha com desconto automático em toda a loja.',
  hero_cta_primary: 'Explorar Loja Oficial',
  hero_cta_secondary: 'Lotes Intermed 2026',
  hero_stat1_value: 'PIX',
  hero_stat1_label: 'Aprovação imediata',
  hero_stat2_value: '15 MIN',
  hero_stat2_label: 'Reserva atômica de lote no checkout',
  hero_stat3_value: '-22%',
  hero_stat3_label: 'Economia média para Sócios ativos',
  hero_crest_caption: 'Bicampeã • Tradição Medicina UFMT',
  home_featured_badge: 'Destaques da Temporada',
  home_featured_title: 'Loja & Delegação 2026',
  home_member_title: 'Seja Sócio Metralha e pague menos no Intermed',
  home_member_description:
    'Ao ativar sua associação, o desconto é aplicado automaticamente no servidor em todos os produtos da loja e pacotes de delegação.',
  store_badge: 'Produtos Oficiais A.A.A.P.H.K.',
  store_title: 'Loja Oficial Metralha',
  store_subtitle:
    'Estoque atualizado em tempo real. Sócios ativos recebem desconto automático no checkout.',
  intermed_badge: 'Delegação Oficial Medicina UFMT',
  intermed_title: 'Intermed 2026 — Lotes Oficiais',
  intermed_subtitle:
    'Controle de vagas com transação atômica no banco de dados. Ao iniciar o pagamento, sua vaga no lote fica travada por 15 minutos exclusivamente para você.',
  membership_badge: 'Associação Oficial A.A.A.P.H.K.',
  membership_title: 'Seja Sócio Metralha',
  membership_subtitle:
    'Apoie as modalidades da Medicina UFMT e desbloqueie preços exclusivos na loja e nos lotes do Intermed automaticamente na sua conta.',
  footer_about:
    'Associação Atlética Acadêmica Paulo Henrique Kohatsu — Faculdade de Medicina da UFMT. Tradição, esporte universitário e raça dentro e fora das quadras.',
  footer_payment_note:
    'Pagamentos seguros com Pix instantâneo e cartão de crédito, reserva automática de estoque em tempo real e confirmação via webhook.',
  contact_instagram: '@atleticametralha',
  contact_whatsapp: '',
  contact_email: 'diretoria@atleticametralha.com.br',
};

interface SiteSettingsContextValue {
  settings: SiteSettingsMap;
  get: (key: string) => string;
  refreshSettings: () => Promise<void>;
  applySettings: (next: SiteSettingsMap) => void;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue | null>(null);

export function SiteSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettingsMap>(DEFAULT_SITE_SETTINGS);

  const refreshSettings = useCallback(async () => {
    try {
      const remote = await apiFetch<SiteSettingsMap>('/api/settings');
      setSettings((prev) => ({ ...prev, ...remote }));
    } catch {
      // fallback to defaults
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    if (settings.page_title) {
      document.title = settings.page_title;
    }
  }, [settings.page_title]);

  const get = useCallback(
    (key: string) => settings[key] ?? DEFAULT_SITE_SETTINGS[key] ?? '',
    [settings]
  );

  const applySettings = useCallback((next: SiteSettingsMap) => {
    setSettings((prev) => ({ ...prev, ...next }));
  }, []);

  return (
    <SiteSettingsContext.Provider value={{ settings, get, refreshSettings, applySettings }}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  const ctx = useContext(SiteSettingsContext);
  if (!ctx) throw new Error('useSiteSettings must be used inside SiteSettingsProvider');
  return ctx;
}
