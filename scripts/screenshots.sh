#!/bin/sh
# Screenshots for the README, from the demo window (fictitious tracks, a
# silent player): docs/screenshots/<lang>-*.png, and the terminal, drawn from
# docs/screenshots/<lang>-terminal-*.png. Needs a display (a real window).
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
out="$root/docs/screenshots"
mkdir -p "$out"
cd "$root/app"

for lang in en pt-BR; do
  if [ "$lang" = en ]; then
    # The demo follows the system's language: switch it in the settings.
    to_lang="await app.press('label:Configurações'); await app.press('label:Idioma'); await app.press('text:English'); await app.wait(300); await app.press('label:All tracks');"
    all="All tracks"; settings="Settings"; now="Now playing"; play="Concreto e Flor, Os Paralelos"
  else
    to_lang=""
    all="Todas as faixas"; settings="Configurações"; now="Tocando agora"; play="Concreto e Flor, Os Paralelos"
  fi
  nsh test src/Demo.tsx --target linux <<STEPS
await app.setViewport(1280, 800); await app.setColorScheme('dark'); await app.wait(500);
$to_lang
await app.press('label:$play'); await app.wait(1200);
await app.screenshot('$out/$lang-library.png');
await app.setColorScheme('light'); await app.wait(600);
await app.screenshot('$out/$lang-library-light.png');
await app.setColorScheme('dark'); await app.wait(300);
await app.press('label:$now'); await app.wait(1500);
await app.screenshot('$out/$lang-now-playing.png');
await app.press('label:$now'); await app.keyboard.press('escape'); await app.wait(300);
await app.press('label:$settings'); await app.wait(800);
await app.screenshot('$out/$lang-settings.png');
await app.press('label:$all'); await app.setViewport(420, 820); await app.wait(900);
await app.screenshot('$out/$lang-narrow.png');
STEPS
done

# The terminal: its screenshots are grids of cells, drawn as PNGs.
grid=${MUSICO_GRID:-$(mktemp -d)}
trap 'rm -f "$root/app/readme-shots.test.tsx"; [ -n "${MUSICO_GRID:-}" ] || rm -rf "$grid"' EXIT
for lang in en pt-BR; do
  first="Maré Alta · Lívia Torres"
  cat > "$root/app/readme-shots.test.tsx" <<TEST
import { open, test } from "nsh/test";
test("terminal screenshots", async () => {
  const app = await open("./src/Demo.tsx", { width: 1120, height: 704, storage: { "musico.language": "$lang" } });
  await app.waitFor("text:$first");
  for (const key of ["down", "down", "down", "enter"]) await app.keyboard.press(key);
  await app.wait(1500);
  for (const key of ["up", "up"]) await app.keyboard.press(key);
  await app.screenshot("$grid/$lang-library.json");
  await app.keyboard.press("t");
  await app.wait(800);
  await app.screenshot("$grid/$lang-now-playing.json");
});
TEST
  nsh test readme-shots.test.tsx --target tui
  for shot in library now-playing; do
    python3 "$root/scripts/tui-png.py" "$grid/$lang-$shot.json" "$out/$lang-terminal-$shot.png"
  done
done
