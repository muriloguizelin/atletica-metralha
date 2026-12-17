# DESIGN.md — Atlética Metralha (A.A.A.P.H.K. Medicina UFMT)

## Product Truth
- **Produto**: Loja oficial, lotes do Intermed, associação (Sócio Metralha) e painel da diretoria da Atlética Metralha (Medicina UFMT, Cuiabá).
- **Pagamentos**: Checkout PagBank (Pix, cartão de crédito/débito e boleto) com reserva atômica de estoque de 15 minutos e confirmação via webhook (`/api/webhooks/pagbank`).
- **Superfícies**:
  - `HomePage`, `MembershipPage`, `IntermedPage`: `persuade` (Dials: V4 M3 D4)
  - `StorePage`, `OrdersPage`, `AuthPage`, `AdminPage`: `operate` (Dials: V2 M2 D6)

## Design Tokens

```design-tokens
colors:
  bg-canvas: "#f7f5f0"
  bg-surface: "#ffffff"
  bg-subtle: "#eeebe4"
  bg-inverse: "#091126"
  bg-inverse-elevated: "#111c3a"
  text-primary: "#101729"
  text-secondary: "#3e4656"
  text-muted: "#576071"
  text-inverse: "#f7f5f0"
  text-inverse-muted: "#b5bfcf"
  border-subtle: "#dcd7cd"
  border-input: "#7d8491"
  accent-solid: "#a61c26"
  accent-hover: "#8a151e"
  accent-text: "#9e1b24"
  gold-solid: "#eab308"
  gold-on-dark: "#f5c438"
typography:
  display: "Barlow Condensed"
  body: "DM Sans"
  mono: "JetBrains Mono"
radii:
  card: "12px"
  control: "8px"
  badge: "6px"
```

## Decisions
- Opaque surfaces everywhere: sem `backdrop-blur` decorativo nem blobs de blur atrás do escudo.
- Uma ação primária preenchida (`accent-solid`) por view; ações secundárias usam borda ou texto.
- Contrastes verificados em WCAG AA (>= 4.5:1 para texto normal, >= 3:1 para bordas de input).
- Press scale fixo em `0.96` com `150ms ease-out`, apenas em controles habilitados e respeitando `prefers-reduced-motion`.
