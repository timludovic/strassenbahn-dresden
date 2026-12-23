#!/usr/bin/env bash
# Baut das itch-Paket und lädt es in den Kanal html5 von timludovic/tramsim.
#   bash tools/itch_publish.sh            # pusht
#   bash tools/itch_publish.sh --dry-run  # nur bauen
set -euo pipefail
cd "$(dirname "$0")/.."

python3 tools/itch_build.py

if [ "${1:-}" = "--dry-run" ]; then
  echo "nur gebaut, kein Upload"
  exit 0
fi

KEY="${BUTLER_API_KEY:-${Itch_Api_Key:-${Itch:-}}}"
KEYFILE="${ITCH_KEY_FILE:-$HOME/.config/strassenbahn/itch.key}"
if [ -z "$KEY" ] && [ -r "$KEYFILE" ]; then
  KEY="$(tr -d '[:space:]' < "$KEYFILE")"
fi
if [ -z "$KEY" ]; then
  echo "Kein API-Key gefunden (BUTLER_API_KEY, Itch_Api_Key, Itch oder $KEYFILE)." >&2
  exit 1
fi

# butler: https://broth.itch.zone/butler/linux-amd64/LATEST/archive/default (macOS arm64: darwin-arm64)
BUTLER="${BUTLER_BIN:-$HOME/bin/butler}"
if [ ! -x "$BUTLER" ]; then
  echo "butler nicht gefunden: $BUTLER" >&2
  exit 1
fi

BUTLER_API_KEY="$KEY" "$BUTLER" push dist/itch timludovic/tramsim:html5 "$@"
