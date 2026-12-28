# CONTEXT.md — Atlética Metralha (A.A.A. Paulo Henrique Kohatsu • Medicina UFMT)

Plataforma oficial da **Atlética Metralha (A.A.A.P.H.K. — Faculdade de Medicina da UFMT, Cuiabá)** composta por duas superfícies integradas ao mesmo back-end e banco PostgreSQL:

1. **Loja Pública & Área do Aluno (`/`, `/loja`, `/intermed`, `/associacao`, `/pedidos`, `/entrar`)**:
   - Catálogo com múltiplas fotos por produto (galeria + lightbox) e variações em 2 etapas (`Cor - Tamanho`).
   - Lotes do Intermed com reserva atômica de 15 minutos e ficha de delegação.
   - Programa Sócio Metralha com desconto automático calculado no servidor.
   - Carrinho com cupons de desconto e checkout hospedado via **PagBank** (com `Idempotency-Key`).
2. **Portal da Diretoria (`/diretoria`, `/diretoria/entrar`)**:
   - Sistema separado da loja pública, com barra e login próprios.
   - RBAC em tempo real: **Presidente, Vice-Presidente e Secretário** têm acesso total e definem o escopo de **Financeiro, Esportes e Eventos**.
   - **Logs de Auditoria (`audit_logs`)**: registro imutável de quem executou cada ação administrativa.

## Garantias de Arquitetura & Segurança
- **Idempotência de ponta a ponta**:
  - `POST /api/orders` e `POST /api/memberships/subscribe/{planId}` aceitam `Idempotency-Key` (tabela `idempotency_keys`, TTL 24h, hash SHA-256 do payload).
  - `POST /api/webhooks/pagbank` deduplica eventos em `webhook_events` (`provider + paymentId + status`) e valida `x-authenticity-token` via SHA-256.
- **Concorrência**: reserva de estoque e consumo de cupons usam `SELECT ... FOR UPDATE` transacional, com expiração automática após 15 minutos (`OrderExpirationJob`).
- **Proteção HTTP**: `RateLimitingFilter` por IP (`429`), `LoggingFilter` com `X-Request-Id`, headers CSP / `X-Frame-Options: DENY` / `Referrer-Policy` e senhas com BCrypt.
- **CI**: GitHub Actions (`.github/workflows/ci.yml`) roda `mvn test` e `npm run build` em todo push/PR.
