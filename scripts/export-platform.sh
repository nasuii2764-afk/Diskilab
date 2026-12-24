#!/usr/bin/env bash
# Copy only the tracked files for one platform into a clean folder.
# Usage: scripts/export-platform.sh web|android|windows [dest]
set -euo pipefail

platform="${1:?usage: export-platform.sh web|android|windows [dest]}"
dest="${2:-/tmp/diski-export/$platform}"
root="$(cd "$(dirname "$0")/.." && pwd)"

common='^(src/|public/|index.html$|package\.json$|package-lock\.json$|tsconfig\.json$|vite\.config\.ts$|capacitor\.config\.ts$|docs/|scripts/)'
case "$platform" in
  web)     extra='^(README\.md$)' ;;
  android) extra='^(android/|README\.md$)' ;;
  windows) extra='^(electron/|build/|README\.md$)' ;;
  *) echo "unknown platform: $platform" >&2; exit 1 ;;
esac

rm -rf "$dest"
mkdir -p "$dest"
cd "$root"
git ls-files -z | grep -zE "$common|$extra" | while IFS= read -r -d '' f; do
  mkdir -p "$dest/$(dirname "$f")"
  cp -p "$f" "$dest/$f"
done

# Drop folders that belong to another platform.
case "$platform" in
  web)     rm -rf "$dest/ios" "$dest/android" "$dest/electron" "$dest/build" ;;
  android) rm -rf "$dest/ios" "$dest/electron" ;;
  windows) rm -rf "$dest/ios" "$dest/android" ;;
esac

echo "exported $platform -> $dest"
du -sh "$dest"
