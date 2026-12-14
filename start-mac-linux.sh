#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if command -v python3 >/dev/null 2>&1; then
  exec python3 serve.py "$@"
elif command -v node >/dev/null 2>&1; then
  exec node serve.mjs "$@"
else
  echo "Please install Python 3 or Node.js to start the local server."
  exit 1
fi
