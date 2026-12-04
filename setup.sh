#!/usr/bin/env bash
# Setup em um comando: instala, testa, compila e inicia o Sócio Comercial de IA.
set -euo pipefail
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Instale o Node.js 22+ primeiro."; exit 1; }
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] || { echo "Node 22+ necessário (usa node:sqlite)."; exit 1; }
npm install
npm test
npm run build
echo "Pronto! Abrindo em http://localhost:${PORT:-3000} — conclua o Setup Completo na tela."
exec npm start -- --port "${PORT:-3000}"
