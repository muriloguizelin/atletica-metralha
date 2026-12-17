# AGENTS.md — Atlética Metralha (A.A.A.P.H.K. • Medicina UFMT)

Guia obrigatório para qualquer agente ou desenvolvedor que editar este repositório.

---

## 1. Sistema de Cores e Design Tokens (LEIA ANTES DE EDITAR QUALQUER UI)

As cores do frontend são definidas por **tokens semânticos** em `frontend/src/index.css` e expostas no Tailwind em `frontend/tailwind.config.js`.

### PROIBIDO (classes que NÃO existem e deixam botões invisíveis)
Nunca use classes de cor customizadas inexistentes como:
- ❌ `navy-950`, `navy-900`, `navy-800`, `navy-700`
- ❌ `crimson-900`, `crimson-700`, `crimson-600`, `crimson-500`
- ❌ `gold-400`, `gold-500`, `gold-600`

Se usar qualquer uma dessas, o Tailwind ignora a classe e o elemento fica **transparente** (ex.: `bg-crimson-600 text-white` vira texto branco em fundo branco!).

### Tokens Oficiais Permitidos (`tailwind.config.js`)

| Papel | Classe Tailwind | Valor base |
|---|---|---|
| Fundo da página | `bg-canvas` | `#f7f5f0` |
| Fundo de cards / painéis | `bg-surface` | `#ffffff` |
| Fundo sutil / secundário | `bg-subtle` | `#eeebe4` |
| Fundo escuro (Navbar, Hero, Footer) | `bg-inverse` / `bg-inverse-elevated` | `#091126` / `#111c3a` |
| Borda em fundo claro | `border-line-subtle` / `border-line-input` | `#dcd7cd` / `#7d8491` |
| Borda em fundo escuro | `border-inverse-border` | `#1c2c57` |
| Texto principal (fundo claro) | `text-ink-primary` | `#101729` |
| Texto secundário / muted | `text-ink-secondary` / `text-ink-muted` | `#3e4656` / `#576071` |
| Texto em fundo escuro | `text-ink-inverse` / `text-ink-inverse-muted` | `#f7f5f0` / `#b5bfcf` |
| **Botão CTA Primário (Loja/Compra)** | `bg-accent-solid hover:bg-accent-hover text-ink-inverse` | `#a61c26` → `#8a151e` |
| Texto / Badge de destaque bordô | `text-accent-text` / `bg-accent-subtle` | `#9e1b24` / `#fdecee` |
| **Destaque Dourado** | `text-gold-onDark` (fundo escuro) / `text-gold-solid` / `bg-gold-subtle` | `#f5c438` / `#eab308` |
| **Seleção Ativa / Confirmação / Salvar / Criar** | `bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600` | Verde Tailwind padrão |
| **Estado Inativo (chips/toggles)** | `bg-white text-slate-600 border-slate-300` | Contraste claro vs verde |
| Status semânticos | `bg-status-success-bg text-status-success-text`, `warning`, `danger` | Definidos em `index.css` |

### Regras Obrigatórias de Contraste e UI
1. **Todo botão com `text-white` ou `text-ink-inverse` DEVE ter um fundo sólido existente** (`bg-accent-solid`, `bg-emerald-600`, `bg-inverse`, etc.).
2. **Toggles e seletores (ex.: Tamanho Único vs Roupa, Cor, Tamanho)** devem sempre ter contraste óbvio entre selecionado (`bg-emerald-600 text-white` + `✓`) e não selecionado (`bg-white text-slate-600 border-slate-300`).
3. **Antes de finalizar qualquer edição no frontend**, rode uma busca em `frontend/src` por `(crimson-|navy-|gold-400|gold-500|gold-600)` e garanta **0 ocorrências**, além de `npm run build` sem erros.

---

## 2. Arquitetura e Regras de Negócio

- **Backend**: Java 21 + Spring Boot 3 (`backend/`), PostgreSQL 16 + Flyway (`backend/src/main/resources/db/migration/`).
  - Nunca crie duas migrations com o mesmo número `V<n>__`. Sempre confira a última versão em `db/migration/` antes de adicionar uma nova.
  - Valores monetários sempre em **centavos (`INTEGER`)**.
  - Reserva de estoque/lotes sempre com `SELECT ... FOR UPDATE` transacional e expiração automática via `OrderExpirationJob`.
- **Uploads persistentes**:
  - Imagens enviadas pelo admin vão para `/app/uploads` (volume Docker `metralha_uploads`), servidas em `GET /api/uploads/{filename}`.
  - `frontend/nginx.conf` mantém `client_max_body_size 10m;` para permitir uploads até 5–10 MB.
- **CMS / Configurações dinâmicas**:
  - Textos do site, logo, título da aba e barra de aviso vivem na tabela `site_settings` (`GET /api/settings` e `PUT /api/admin/settings`) e são consumidos via `useSiteSettings()` (`SiteSettingsContext.tsx`).
  - Nunca volte a hardcodar textos editáveis que já existem em `SiteSettingsContext.tsx`.
- **Variações `Cor - Tamanho`**:
  - Produtos com cor/variação + tamanho usam o padrão `"<Cor> - <Tamanho>"` em `product_variants.label` (ex.: `"Azul escuro - M"`), permitindo estoque individual por combinação e seleção em 2 etapas na `StorePage.tsx`.
- **Docker**:
  - `backend/Dockerfile` usa `--mount=type=cache,target=/root/.m2` para builds rápidos sem `mvn dependency:go-offline`.
  - Comando padrão para atualizar em produção/local: `docker compose up -d --build`.
