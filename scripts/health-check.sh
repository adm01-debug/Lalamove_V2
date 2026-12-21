#!/bin/bash
# health-check.sh - Lalamove Guardian
set -e

echo "🏥 Health Check - Lalamove Guardian"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# O dev server sobe em 8080 (vite.config.ts server.port).
FRONTEND_URL="${FRONTEND_URL:-http://localhost:8080}"
SUPABASE_URL="${VITE_SUPABASE_URL:-http://localhost:54321}"

echo ""
echo "🌐 Frontend ($FRONTEND_URL)"
if curl -sSf "$FRONTEND_URL" > /dev/null 2>&1; then
  echo "   ✅ OK"
else
  echo "   ❌ FALHOU"
  exit 1
fi

echo ""
echo "🔌 Supabase API ($SUPABASE_URL)"
# O gateway local responde 401 sem apikey — qualquer HTTP < 500 prova que esta de pe.
CODIGO=$(curl -s -o /dev/null -w "%{http_code}" "$SUPABASE_URL/rest/v1/" 2>/dev/null || echo "000")
if [ "$CODIGO" -ge 200 ] && [ "$CODIGO" -lt 500 ]; then
  echo "   ✅ OK (HTTP $CODIGO)"
else
  echo "   ❌ FALHOU (HTTP $CODIGO)"
  exit 1
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Health Check Completo!"
