#!/usr/bin/env sh
# Restore do PostgreSQL (e opcionalmente uploads) a partir de um backup gerado por scripts/backup.sh ou container backup
# Uso: ./scripts/restore.sh ./backups/db-20261230-120000.dump [./backups/uploads-20261230-120000.tar.gz]
set -eu

DB_DUMP="${1:-}"
UPLOADS_TAR="${2:-}"

if [ -z "$DB_DUMP" ] || [ ! -f "$DB_DUMP" ]; then
  echo "Uso: $0 <caminho-do-arquivo-db-*.dump> [caminho-do-uploads-*.tar.gz]"
  exit 1
fi

echo "[restore] Restaurando banco a partir de $DB_DUMP..."
docker compose exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < "$DB_DUMP"

if [ -n "$UPLOADS_TAR" ] && [ -f "$UPLOADS_TAR" ]; then
  echo "[restore] Restaurando uploads a partir de $UPLOADS_TAR..."
  docker compose exec -T backend sh -c 'mkdir -p /app/uploads && tar -xzf - -C /app/uploads' < "$UPLOADS_TAR"
fi

echo "[restore] Concluído com sucesso."
