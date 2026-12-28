# Executando os Testes — Atlética Metralha

A suíte do back-end utiliza **JUnit 5 + Mockito + Spring Test** para garantir as regras críticas de negócio:
- Idempotência HTTP (`Idempotency-Key` + detecção de conflito `409`)
- Idempotência de webhook PagBank (`webhook_events` sem baixa duplicada de estoque)
- Assinatura SHA-256 (`x-authenticity-token`) e parse do payload PagBank
- Reserva atômica de estoque e estorno/expiração
- Cálculo, limites e consumo/liberação de cupons de desconto
- RBAC da Diretoria (Executiva com acesso total vs. Diretores setoriais)
- Rate limiting por IP (`429 Too Many Requests`)

## Rodando via Docker (sem precisar de Maven instalado)

### Windows (PowerShell)
```powershell
docker run --rm `
  -v "${PWD}/backend:/app" `
  -v "metralha_m2_cache:/root/.m2" `
  -w /app `
  maven:3.9.9-eclipse-temurin-21-alpine `
  mvn -B test
```

### Linux / macOS
```bash
docker run --rm \
  -v "$(pwd)/backend:/app" \
  -v "metralha_m2_cache:/root/.m2" \
  -w /app \
  maven:3.9.9-eclipse-temurin-21-alpine \
  mvn -B test
```

## Front-end (TypeScript + Vite Build)
```bash
cd frontend
npm ci
npm run build
```
