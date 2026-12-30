#!/usr/bin/env bash
# ローカル PostgreSQL に一時クラスタを作り、schema.sql → マイグレーション → テストの順に実行する。
#   使い方: bash supabase/tests/local/run.sh   （本番のデータには触れない）
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin | tail -1)}"
DATA="$(mktemp -d /tmp/ensemble-pg.XXXXXX)"
PORT="${PGPORT:-54330}"
RUNAS=""
if [ "$(id -u)" = "0" ]; then RUNAS="runuser -u postgres --"; chown postgres "$DATA"; fi
cleanup() { $RUNAS "$PGBIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT
$RUNAS "$PGBIN/initdb" -D "$DATA" -U postgres --auth=trust -E UTF8 --locale=C.UTF-8 >/dev/null
$RUNAS "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp -c listen_addresses='' -c TimeZone=Asia/Tokyo -c wal_level=logical" -l "$DATA/log" -w start >/dev/null
export PGOPTIONS="-c client_min_messages=warning"
PSQL=(psql -h /tmp -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -f "$ROOT/supabase/tests/local/00_supabase_stub.sql"
echo "▶ schema  schema.sql"
"${PSQL[@]}" -f "$ROOT/supabase/schema.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "▶ migrate $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
for f in "$ROOT"/supabase/tests/[0-9]*.sql; do
  echo "▶ test    $(basename "$f")"
  # \echo 'NG: …' \quit は psql を正常終了させるので、出力に NG があれば失敗にする
  out=$(PGOPTIONS="-c client_min_messages=notice" "${PSQL[@]}" -o /dev/null -f "$f" 2>&1) || { echo "$out"; exit 1; }
  echo "$out"
  if grep -q "NG:" <<<"$out"; then echo "❌ $(basename "$f") failed"; exit 1; fi
done
echo "✅ all database tests passed"
