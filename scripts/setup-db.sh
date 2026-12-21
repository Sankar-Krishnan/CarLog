#!/usr/bin/env bash
# Starts the local SQL Server and points the API at it through user-secrets.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || { printf 'MSSQL_SA_PASSWORD=Dev%s!a\n' "$(openssl rand -hex 12)" > .env; chmod 600 .env; }
docker compose up -d
source .env
dotnet user-secrets --project src/Api set ConnectionStrings:Default \
  "Server=localhost,1433;Database=CarLog;User Id=sa;Password=$MSSQL_SA_PASSWORD;TrustServerCertificate=True" >/dev/null
dotnet tool restore >/dev/null
# SQL Server takes a few seconds to accept connections after the container starts.
for attempt in 1 2 3 4 5 6; do
  ASPNETCORE_ENVIRONMENT=Development dotnet ef database update --project src/Api && break
  [ "$attempt" = 6 ] && exit 1
  sleep 5
done
echo "Local database is ready."
