#!/usr/bin/env sh
# Backup sob demanda do PostgreSQL + uploads (rodar na VPS antes de qualquer deploy)
set -eu

TS="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"

echo "[backup] Gerando dump do banco em $BACKUP_DIR/db-$TS.dump..."
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$BACKUP_DIR/db-$TS.dump"

echo "[backup] Compactando uploads em $BACKUP_DIR/uploads-$TS.tar.gz..."
docker compose exec -T backend sh -c 'tar -czf - -C /app/uploads .' > "$BACKUP_DIR/uploads-$TS.tar.gz"

echo "[backup] Concluído:"
ls -lh "$BACKUP_DIR/db-$TS.dump" "$BACKUP_DIR/uploads-$TS.tar.gz"
