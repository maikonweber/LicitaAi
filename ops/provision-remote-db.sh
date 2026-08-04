#!/usr/bin/env bash
# Provision LicitaAi Postgres on the central VPS (169.58.32.162).
#
# Preferred: ADMIN_* with CREATEDB → role `licita` + database `licitamais`.
# Fallback: schema `licitamais` inside ADMIN database (when CREATEDB denied).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

ADMIN_HOST="${ADMIN_DATABASE_HOST:-169.58.32.162}"
ADMIN_PORT="${ADMIN_DATABASE_PORT:-5432}"
ADMIN_USER="${ADMIN_DATABASE_USER:-mutterclips}"
ADMIN_PASSWORD="${ADMIN_DATABASE_PASSWORD:?Set ADMIN_DATABASE_PASSWORD}"
ADMIN_DB="${ADMIN_DATABASE_NAME:-mutterclips}"

LICITA_USER="${DATABASE_USER:-licita}"
LICITA_PASSWORD="${DATABASE_PASSWORD:-}"
LICITA_DB="${DATABASE_NAME:-licitamais}"

export PGPASSWORD="$ADMIN_PASSWORD"

psql_admin() {
  psql -h "$ADMIN_HOST" -p "$ADMIN_PORT" -U "$ADMIN_USER" -d "$ADMIN_DB" -v ON_ERROR_STOP=1 "$@"
}

echo "==> Admin ${ADMIN_USER}@${ADMIN_HOST}:${ADMIN_PORT}/${ADMIN_DB}"

CREATEDB="$(psql_admin -tAc "SELECT rolcreatedb FROM pg_roles WHERE rolname = current_user" | tr -d '[:space:]')"
SUPER="$(psql_admin -tAc "SELECT rolsuper FROM pg_roles WHERE rolname = current_user" | tr -d '[:space:]')"
echo "    rolcreatedb=${CREATEDB} rolsuper=${SUPER}"

MODE="database"
if [[ "$CREATEDB" != "t" && "$SUPER" != "t" ]]; then
  MODE="schema"
  echo "==> No CREATEDB privilege — falling back to isolated SCHEMA '${LICITA_DB}' in database '${ADMIN_DB}'"
fi

if [[ "$MODE" == "database" ]]; then
  if [[ -z "$LICITA_PASSWORD" ]]; then
    echo "DATABASE_PASSWORD is required for database mode" >&2
    exit 1
  fi
  echo "==> Creating role '${LICITA_USER}' + database '${LICITA_DB}'"
  psql_admin <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${LICITA_USER}') THEN
    CREATE ROLE ${LICITA_USER} LOGIN PASSWORD '${LICITA_PASSWORD}';
  ELSE
    ALTER ROLE ${LICITA_USER} WITH LOGIN PASSWORD '${LICITA_PASSWORD}';
  END IF;
END
\$\$;
SQL
  DB_EXISTS="$(psql_admin -tAc "SELECT 1 FROM pg_database WHERE datname='${LICITA_DB}'" | tr -d '[:space:]')"
  if [[ "$DB_EXISTS" != "1" ]]; then
    psql_admin -c "CREATE DATABASE ${LICITA_DB} OWNER ${LICITA_USER};"
  else
    psql_admin -c "ALTER DATABASE ${LICITA_DB} OWNER TO ${LICITA_USER};"
  fi
  psql_admin -c "GRANT ALL PRIVILEGES ON DATABASE ${LICITA_DB} TO ${LICITA_USER};"
  export PGPASSWORD="$ADMIN_PASSWORD"
  psql -h "$ADMIN_HOST" -p "$ADMIN_PORT" -U "$ADMIN_USER" -d "$LICITA_DB" -v ON_ERROR_STOP=1 <<SQL
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
GRANT ALL ON SCHEMA public TO ${LICITA_USER};
ALTER SCHEMA public OWNER TO ${LICITA_USER};
SQL
  export PGPASSWORD="$LICITA_PASSWORD"
  psql -h "$ADMIN_HOST" -p "$ADMIN_PORT" -U "$LICITA_USER" -d "$LICITA_DB" -c "SELECT current_user, current_database();"
  echo "MODE=database"
  echo "DATABASE_HOST=${ADMIN_HOST}"
  echo "DATABASE_PORT=${ADMIN_PORT}"
  echo "DATABASE_USER=${LICITA_USER}"
  echo "DATABASE_NAME=${LICITA_DB}"
  echo "DATABASE_SCHEMA=public"
else
  echo "==> Creating schema '${LICITA_DB}' owned by ${ADMIN_USER}"
  psql_admin <<SQL
CREATE SCHEMA IF NOT EXISTS ${LICITA_DB} AUTHORIZATION ${ADMIN_USER};
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
GRANT ALL ON SCHEMA ${LICITA_DB} TO ${ADMIN_USER};
ALTER DEFAULT PRIVILEGES IN SCHEMA ${LICITA_DB} GRANT ALL ON TABLES TO ${ADMIN_USER};
ALTER DEFAULT PRIVILEGES IN SCHEMA ${LICITA_DB} GRANT ALL ON SEQUENCES TO ${ADMIN_USER};
SQL
  psql_admin -c "SELECT current_user, current_database(), '${LICITA_DB}' AS schema;"
  # Patch .env toward schema mode (admin credentials + schema)
  if [[ -f .env ]]; then
    python3 - <<'PY'
from pathlib import Path
import os
env_path = Path('.env')
text = env_path.read_text()
replacements = {
    'DATABASE_HOST': os.environ.get('ADMIN_HOST') or os.environ.get('ADMIN_DATABASE_HOST', '169.58.32.162'),
    'DATABASE_PORT': os.environ.get('ADMIN_PORT') or '5432',
    'DATABASE_USER': os.environ['ADMIN_USER'] if False else None,
}
PY
  fi
  echo "MODE=schema"
  echo "DATABASE_HOST=${ADMIN_HOST}"
  echo "DATABASE_PORT=${ADMIN_PORT}"
  echo "DATABASE_USER=${ADMIN_USER}"
  echo "DATABASE_NAME=${ADMIN_DB}"
  echo "DATABASE_SCHEMA=${LICITA_DB}"
  echo "DATABASE_PASSWORD=<admin password>"
fi

echo "==> Done"
