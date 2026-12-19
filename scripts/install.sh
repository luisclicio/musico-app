#!/bin/sh
# Installs Musico for the current user, or updates it: run it again to update.
#
#   curl -fsSL https://github.com/@REPO@/releases/latest/download/install.sh | sh
#   ... | sh -s -- --version 0.2.0     a given version
#   ... | sh -s -- --uninstall         removes Musico (keeps your library and settings)
#
# The app goes to ~/.local/share/musico/app (the folder Musico updates itself
# in, from its settings), ~/.local/bin/musico points at its launcher and the
# app menu gets its entry. An update swaps the folder whole.
# MUSICO_REPO picks another repository (owner/name); MUSICO_DOWNLOAD a folder
# (URL) with the release's files, for trying the script without GitHub.
set -eu

repo="${MUSICO_REPO:-@REPO@}"
data="${XDG_DATA_HOME:-$HOME/.local/share}"
home="$data/musico"
bin="$HOME/.local/bin"
want=""
action=install

say() { printf 'musico: %s\n' "$*" >&2; }
fail() { say "$*"; exit 1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --version) want="${2:-}"; shift 2 ;;
    --version=*) want="${1#*=}"; shift ;;
    --uninstall) action=uninstall; shift ;;
    -h|--help) sed -n '2,12p' "$0" 2>/dev/null || true; exit 0 ;;
    *) fail "unknown option: $1" ;;
  esac
done

desktop="$data/applications/dev.musico.app.desktop"
icon="$data/icons/hicolor/256x256/apps/dev.musico.app.png"

if [ "$action" = uninstall ]; then
  rm -rf "$home"
  rm -f "$desktop" "$icon"
  [ -L "$bin/musico" ] && rm -f "$bin/musico"
  command -v update-desktop-database > /dev/null 2>&1 && update-desktop-database -q "$data/applications" || true
  say "removed. Your library and settings stay in ~/.local/share/dev.musico.app."
  exit 0
fi

[ "$(uname -s)" = Linux ] || fail "Musico runs on Linux for now."
case "$(uname -m)" in
  x86_64|amd64) arch=x86_64 ;;
  aarch64|arm64) arch=aarch64 ;;
  *) fail "no build for $(uname -m)." ;;
esac
command -v curl > /dev/null 2>&1 || fail "needs curl."
command -v tar > /dev/null 2>&1 || fail "needs tar."

# The version: the one asked for, else the latest release's tag.
if [ -z "$want" ] && [ -n "${MUSICO_DOWNLOAD:-}" ]; then
  fail "MUSICO_DOWNLOAD needs --version."
fi
if [ -z "$want" ]; then
  latest=$(curl -fsSLI -o /dev/null -w '%{url_effective}' "https://github.com/$repo/releases/latest") ||
    fail "could not reach GitHub."
  want="${latest##*/}"
fi
version="${want#v}"
case "$version" in ''|*[!0-9A-Za-z.+-]*) fail "no release found (got \"$want\")." ;; esac

app="$home/app"
current=""
[ -f "$app/nsh/app.json" ] && current=$(sed -n 's/.*"version" *: *"\([^"]*\)".*/\1/p' "$app/nsh/app.json" | head -1)
if [ "$current" = "$version" ] && [ -x "$app/musico" ]; then
  say "Musico $version is already installed."
  exit 0
fi

name="musico-$version-linux-$arch"
base="${MUSICO_DOWNLOAD:-https://github.com/$repo/releases/download/v$version}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

say "downloading Musico $version ($arch)..."
curl -fsSL -o "$work/$name.tar.gz" "$base/$name.tar.gz" || fail "could not download $name.tar.gz."
curl -fsSL -o "$work/SHA256SUMS" "$base/SHA256SUMS" || fail "could not download the checksums."
sum=$(grep " $name.tar.gz\$" "$work/SHA256SUMS" | cut -d' ' -f1)
[ -n "$sum" ] || fail "no checksum for $name.tar.gz."
if command -v sha256sum > /dev/null 2>&1; then
  got=$(sha256sum "$work/$name.tar.gz" | cut -d' ' -f1)
else
  got=$(shasum -a 256 "$work/$name.tar.gz" | cut -d' ' -f1)
fi
[ "$got" = "$sum" ] || fail "the download does not match its checksum."

mkdir -p "$home"
tar -xzf "$work/$name.tar.gz" -C "$work"
[ -x "$work/$name/musico" ] || fail "the archive has no Musico in it."
# Beside the app first (same filesystem), then two renames.
rm -rf "$home/app.new" "$home/app.old"
mv "$work/$name" "$home/app.new"
[ -d "$app" ] && mv "$app" "$home/app.old"
mv "$home/app.new" "$app"
rm -rf "$home/app.old" "$home/versions" "$home/current"   # an earlier layout

mkdir -p "$bin" "$(dirname "$desktop")" "$(dirname "$icon")"
ln -sfn "$app/musico" "$bin/musico"
sed "s|^Exec=.*|Exec=$bin/musico|" "$app/share/applications/dev.musico.app.desktop" > "$desktop"
cp "$app/share/icons/hicolor/256x256/apps/dev.musico.app.png" "$icon"
command -v update-desktop-database > /dev/null 2>&1 && update-desktop-database -q "$data/applications" || true

if [ -n "$current" ]; then
  say "updated $current -> $version."
  say "A musicod still running keeps the old version until Musico is closed for a while."
else
  say "installed Musico $version: run \`musico\` (or \`musico --tui\` in a terminal)."
fi
case ":$PATH:" in *":$bin:"*) ;; *) say "add $bin to your PATH to run \`musico\`." ;; esac
if command -v ldconfig > /dev/null 2>&1 && ! ldconfig -p 2> /dev/null | grep -q 'libgtk-4\.so\.1'; then
  say "the window needs GTK 4.14 or later; install it from your distribution (\`musico --tui\` works without it)."
fi
