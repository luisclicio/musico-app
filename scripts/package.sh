#!/usr/bin/env bash
# Packages Musico for Linux as one flat folder: `musico` opens the window and
# `musico --tui` the terminal. nsh packages the two hosts apart (`--target
# linux` and `--target tui`) with the same app bundle, so the folder holds
# both beside one `nsh/`, musicod beside them (where the bridge looks for
# it) and the launcher that picks one. Flat, because nsh's updater replaces
# the folder holding the running executable: all of it updates at once.
#
#   scripts/package.sh [OUT]    (default: dist)
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
out=$(realpath -m "${1:-$root/dist}")
version=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' "$root/app/nsh.json")
work="$out/.work"
name="musico-$version-linux-$(uname -m)"
dest="$out/$name"

rm -rf "$dest"
# MUSICO_PREBUILT: a folder with nsh's packages already in linux/ and tui/.
if [ -n "${MUSICO_PREBUILT:-}" ]; then
  work=$MUSICO_PREBUILT
else
  rm -rf "$work"
  mkdir -p "$work"
  (cd "$root/app" && nsh package --target linux -o "$work/linux" && nsh package --target tui -o "$work/tui")
fi
cargo build --release -p musicod --manifest-path "$root/Cargo.toml"

lib="$dest"                                  # one flat folder
mkdir -p "$dest/share/applications" "$dest/share/icons/hicolor/256x256/apps" "$dest/share/metainfo"
gui="$work/linux/Musico"
cp -r "$gui/nsh" "$lib/nsh"                   # the window's app.json: the terminal ignores singleInstance
cp "$gui/Musico" "$lib/musico-gui"
cp "$work/tui/Musico/musico" "$lib/musico-tui"
cp "$root/target/release/musicod" "$lib/musicod"
strip "$lib/musico-gui" "$lib/musico-tui" "$lib/musicod"
cmp -s "$gui/nsh/bundle.nshc" "$work/tui/Musico/nsh/bundle.nshc" || { echo "the two hosts' bundles differ" >&2; exit 1; }

cat > "$dest/musico" <<'SH'
#!/bin/sh
# Musico: the window, or the terminal with --tui (also where there is no display).
lib="$(dirname "$(readlink -f "$0")")"
tui=0
[ -z "${WAYLAND_DISPLAY:-}${DISPLAY:-}" ] && tui=1
# --tui is the launcher's; the app gets every other argument.
for a do
  shift
  if [ "$a" = "--tui" ]; then tui=1; else set -- "$@" "$a"; fi
done
[ "$tui" = 1 ] && exec "$lib/musico-tui" "$@"
exec "$lib/musico-gui" "$@"
SH
chmod +x "$dest/musico"

sed -e 's/^Exec=.*/Exec=musico/' -e 's/^Categories=.*/Categories=AudioVideo;Audio;Player;/' "$gui/dev.musico.app.desktop" > "$dest/share/applications/dev.musico.app.desktop"
cp "$gui/dev.musico.app.png" "$dest/share/icons/hicolor/256x256/apps/dev.musico.app.png"
cp "$gui/dev.musico.app.metainfo.xml" "$dest/share/metainfo/"
cp "$root/app/src/ui/fonts/LICENSE" "$dest/FONT-LICENSE"
cp "$root/LICENSE" "$dest/LICENSE"

tar -C "$out" -czf "$out/$name.tar.gz" "$name"
[ -n "${MUSICO_PREBUILT:-}" ] || rm -rf "$work"
echo "$dest"
echo "$out/$name.tar.gz ($(du -h "$out/$name.tar.gz" | cut -f1))"
