# Atlética Metralha — Medicina UFMT (A.A.A.P.H.K.)

Sistema completo de **Loja Oficial**, **Pacotes do Intermed**, **Associação (Sócio Metralha)**, **Checkout PagBank + Webhooks** e **Painel da Diretoria**, totalmente dockerizado para deploy em VPS.

## Stack
- **Back-end**: Java 21 + Spring Boot 3 (Spring Security + JWT, JPA/Hibernate, Flyway)
- **Banco de dados**: PostgreSQL 16 (transações ACID + `SELECT ... FOR UPDATE` para reserva atômica de estoque/lotes)
- **Front-end**: React 18 + TypeScript + Vite + Tailwind CSS + Nginx (reverse proxy para `/api`)
- **Pagamentos**: Checkout PagBank (Pix, cartão de crédito/débito e boleto) + Webhook com validação SHA-256 (`x-authenticity-token`) + modo Sandbox local

## Subir localmente ou na VPS com Docker

1. Copie `.env.example` para `.env` e ajuste as variáveis (em produção, troque `POSTGRES_PASSWORD`, `APP_JWT_SECRET`, `APP_FRONTEND_URL` e adicione suas credenciais do PagBank):

```bash
cp .env.example .env
```

2. Suba todos os serviços (PostgreSQL + Backend + Frontend):

```bash
docker compose up -d --build
```

3. Acesse:
- **Site / Loja**: `http://localhost:3000`
- **API Health**: `http://localhost:8080/api/health`

## Contas pré-carregadas (seed inicial)
- **Diretoria (Admin)**: `diretoria@atleticametralha.com.br` / `Metralha@2026`
- **Aluno (Teste)**: `aluno@ufmt.br` / `Aluno@2026`

> Em produção, altere as senhas ou remova o usuário de teste em `DataInitializer.java`.

## Modo Sandbox vs. PagBank Real
- Com `PAGBANK_TOKEN` vazio e `PAGBANK_SANDBOX_FALLBACK=true`, os pedidos abrem botões de simulação (Aprovar / Recusar / Estornar) na tela **Meus Pedidos** para testar todo o fluxo de estoque, associação e entrega sem precisar de credenciais.
- Ao preencher `PAGBANK_TOKEN`, `PAGBANK_API_URL` (`https://sandbox.api.pagseguro.com` ou `https://api.pagseguro.com`) e `PAGBANK_WEBHOOK_URL`, o sistema cria checkouts reais via `POST /checkouts` do PagBank e confirma pagamentos via `POST /api/webhooks/pagbank` validando `x-authenticity-token`.
