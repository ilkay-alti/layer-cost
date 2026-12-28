#!/bin/sh
set -eu

# Dokploy / self-hosted PostgreSQL için directUrl (DATABASE_URL_UNPOOLED) otomatik yedeği
if [ -z "${DATABASE_URL_UNPOOLED:-}" ] && [ -n "${DATABASE_URL:-}" ]; then
  export DATABASE_URL_UNPOOLED="$DATABASE_URL"
fi

if [ "${SKIP_DB_PUSH:-false}" != "true" ] && [ -n "${DATABASE_URL:-}" ]; then
  echo "[layercost] Veritabanı şeması kontrol ediliyor (prisma db push)..."
  ATTEMPT=1
  MAX_ATTEMPTS=10
  until /opt/prisma-cli/node_modules/.bin/prisma db push --skip-generate --schema=./prisma/schema.prisma; do
    if [ "$ATTEMPT" -ge "$MAX_ATTEMPTS" ]; then
      echo "[layercost] Veritabanına $MAX_ATTEMPTS denemede ulaşılamadı." >&2
      exit 1
    fi
    echo "[layercost] Veritabanı hazır değil ($ATTEMPT/$MAX_ATTEMPTS), 2 sn bekleniyor..."
    ATTEMPT=$((ATTEMPT + 1))
    sleep 2
  done
  echo "[layercost] Veritabanı şeması güncel."
fi

exec node server.js
