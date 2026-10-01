#!/usr/bin/env bash
# Ensure the local E2E prerequisites exist, then export them.
#
# The sandbox clears /tmp between commands, so the Chromium native library
# path and the pre-minted auth session are rebuilt on demand here instead of
# being assumed to survive.
set -euo pipefail

LD_CACHE="$(dirname "$0")/../.e2e-ldpath"

if [ ! -s "$LD_CACHE" ]; then
  nix build --no-link --print-out-paths \
    nixpkgs#glib nixpkgs#systemdLibs nixpkgs#xorg.libX11 nixpkgs#xorg.libXcomposite \
    nixpkgs#xorg.libXdamage nixpkgs#xorg.libXext nixpkgs#xorg.libXfixes \
    nixpkgs#xorg.libXrandr nixpkgs#xorg.libxcb nixpkgs#libxkbcommon nixpkgs#nss \
    nixpkgs#nspr nixpkgs#atk nixpkgs#at-spi2-atk nixpkgs#at-spi2-core \
    nixpkgs#cups.lib nixpkgs#dbus.lib nixpkgs#expat nixpkgs#libdrm nixpkgs#mesa \
    nixpkgs#pango nixpkgs#cairo nixpkgs#alsa-lib nixpkgs#libgbm 2>/dev/null \
    | sed 's#$#/lib#' | tr '\n' ':' > "$LD_CACHE"
fi

export LD_LIBRARY_PATH="$(cat "$LD_CACHE")${LD_LIBRARY_PATH:-}"
export E2E_BASE_URL="${E2E_BASE_URL:-http://localhost:8080}"

SESSION_FILE="$HOME/.cache/lovable-auth/session.json"
if [ ! -s "$SESSION_FILE" ]; then
  lovable auth-session --json > /dev/null 2>&1 || true
fi
export E2E_SESSION_FILE="$SESSION_FILE"
