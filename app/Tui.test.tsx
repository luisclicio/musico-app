import { expect, open, test } from "nsh/test";

/**
 * The tests read the Portuguese text: they open the app in pt-BR whatever the
 * machine's language, by the app's own saved choice (a terminal run does not
 * take `open`'s `locale`).
 */
const pt = <T extends object>(options: T & { storage?: Record<string, string> }) => ({
  locale: "pt-BR",
  ...options,
  storage: { "musico.language": "pt-BR", ...options.storage },
});

// The terminal layout: run with `nsh test Tui.test.tsx --target tui`.
// Headless runs are never a terminal, so there each test returns at once.

const big = { width: 1120, height: 704 };
/** Whether the app runs in a terminal: its screenshots are cells in JSON, not a picture. */
async function terminal(app: Awaited<ReturnType<typeof open>>) {
  try {
    return new TextDecoder().decode((await app.screenshot()).slice(0, 1)) === "{";
  } catch {
    return false; // headless: no screenshots at all
  }
}

/** The screen as lines of text (a terminal screenshot is a grid of cells). */
async function lines(app: Awaited<ReturnType<typeof open>>) {
  const shot = JSON.parse(new TextDecoder().decode(await app.screenshot()));
  return (shot.rows as { symbol: string }[][]).map((r) => r.map((c) => c.symbol).join("").trimEnd());
}

test("the keys move, play and open the queue", async () => {
  const app = await open("./src/Demo.tsx", pt(big));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press("down");
  await app.keyboard.press("enter");
  await app.waitFor("text:Café Frio");
  expect((await lines(app)).some((l) => l.includes("▶   2  Café Frio"))).toBe(true);
  await app.keyboard.press("q");
  await app.waitFor("text:Fila · 4");
  await app.keyboard.press("n");
  await app.waitFor("text:Fila · 3");
});

test("a track's keys: favorite, add to a playlist, details", async () => {
  const app = await open("./src/Demo.tsx", pt(big));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press("f");
  await app.waitFor("text: 1");
  await app.keyboard.press("a");
  await app.waitFor('text:Adicionar "Avenida Sul" a');
  await app.keyboard.press("escape");
  await app.waitFor('text:Adicionar "Avenida Sul" a', { state: "gone" });
  await app.keyboard.press("i");
  await app.waitFor("text:Detalhes da faixa");
});

test("a new playlist from a track's add menu", async () => {
  const app = await open("./src/Demo.tsx", pt(big));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press("a");
  await app.waitFor("text:+ Nova playlist…");
  for (let i = 0; i < 12; i++) await app.keyboard.press("down");
  await app.keyboard.press("enter");
  await app.waitFor("text:Criar");
  await app.type("label:Nome", "Estrada");
  await app.keyboard.press("enter");
  await app.waitFor("text:Estrada");
});

test("the sections are on 1 to 4 and the help on ?", async () => {
  const app = await open("./src/Demo.tsx", pt(big));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press("3");
  await app.waitFor("text:Favoritas · 0");
  await app.keyboard.press("shift+/");
  await app.waitFor("text:Atalhos");
  await app.keyboard.press("escape");
  await app.waitFor("text:Atalhos", { state: "gone" });
});

test("the now-playing page and back", async () => {
  const app = await open("./src/Demo.tsx", pt(big));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press("enter");
  await app.keyboard.press("t");
  await app.waitFor("text:A seguir");
  await app.keyboard.press("escape");
  await app.waitFor("text:Todas as faixas · 6");
});

test("a narrow terminal shows one pane: the list, the sections on Tab, the queue on q", async () => {
  const app = await open("./src/Demo.tsx", pt({ width: 640, height: 480 }));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  expect(app.texts()).not.toContain("Biblioteca");
  await app.keyboard.press("tab");
  await app.waitFor("text:Biblioteca");
  expect(app.texts()).toContain("Configurações");
  expect(app.shows("text:Maré Alta · Lívia Torres")).toBe(false);
  await app.keyboard.press("escape");
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press("enter");
  await app.keyboard.press("q");
  await app.waitFor("text:Fila · 5");
  expect(app.shows("text:Maré Alta · Lívia Torres")).toBe(false);
});

test("the queue's keys: move with K and J, clear with C", async () => {
  const app = await open("./src/Demo.tsx", pt(big));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press("enter");
  await app.keyboard.press("q");
  await app.waitFor("text:Fila · 5");
  await app.keyboard.press("tab");
  const first = (await lines(app)).find((l) => l.includes(" 1  "))!;
  await app.keyboard.press("shift+j");
  await app.wait(300);
  expect((await lines(app)).find((l) => l.includes(" 1  "))).not.toBe(first);
  await app.keyboard.press("shift+c");
  await app.waitFor("text:Fila · 0");
});

test("the settings open on a comma, and Escape goes back", async () => {
  const app = await open("./src/Demo.tsx", pt(big));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press(",");
  await app.waitFor("text:Pastas da biblioteca");
  expect((await lines(app)).at(-1)).toContain("próximo controle");
  // Tab reaches the settings' controls: the folder, then its remove button.
  await app.keyboard.press("tab");
  await app.keyboard.press("tab");
  await app.keyboard.press("enter");
  await app.waitFor("text:Remover pasta da biblioteca?");
  await app.keyboard.press("escape");
  await app.waitFor("text:Remover pasta da biblioteca?", { state: "gone" });
  await app.keyboard.press("escape");
  await app.wait(300);
  expect((await lines(app)).at(-1)).not.toContain("próximo controle");
});

test("the sidebar's selection skips the group titles", async () => {
  const app = await open("./src/Demo.tsx", pt(big));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press("tab");
  await app.keyboard.press("end");
  await app.keyboard.press("enter");
  await app.waitFor("text:Pastas da biblioteca");
  await app.keyboard.press("escape"); // in the settings Tab goes through their controls
  await app.keyboard.press("home");
  await app.keyboard.press("enter");
  await app.waitFor("text:Todas as faixas · 6");
});

test("the selection follows the track that plays", async () => {
  const app = await open("./src/Demo.tsx", pt({ width: 1120, height: 160 }));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Avenida Sul · Os Paralelos");
  await app.keyboard.press("enter");
  for (let i = 0; i < 5; i++) await app.keyboard.press("n");
  // Only a few rows fit: the last track's row is in sight, selected.
  await app.waitFor("text:Maré Alta · Lívia Torres");
  const screen = await lines(app);
  expect(screen.some((l) => l.includes("▶   6  Maré Alta"))).toBe(true);
  expect(screen.some((l) => l.includes("1  Avenida Sul"))).toBe(false);
});

test("coming back to a list selects the track that plays", async () => {
  const app = await open("./src/Demo.tsx", pt({ width: 1120, height: 160 }));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Avenida Sul · Os Paralelos");
  await app.keyboard.press("enter");
  for (let i = 0; i < 5; i++) await app.keyboard.press("n");
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press(",");
  await app.waitFor("text:Maré Alta · Lívia Torres", { state: "gone" });
  await app.keyboard.press("1");
  await app.waitFor("text:Maré Alta · Lívia Torres");
  expect((await lines(app)).some((l) => l.includes("▶   6  Maré Alta"))).toBe(true);
});

test("the terminal shows the language picked", async () => {
  const app = await open("./src/Demo.tsx", { ...big, storage: { "musico.language": "en" } });
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  const screen = (await lines(app)).join("\n");
  expect(screen).toContain("Tracks");
  expect(screen).toContain("help");
});

test("/ focuses the search, which filters the list; Escape clears it", async () => {
  const app = await open("./src/Demo.tsx", pt(big));
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press("/");
  for (const key of "cafe") await app.keyboard.press(key);
  await app.waitFor('text:Busca "cafe" · 1');
  // The letters went to the field, not to the keys (f would favorite a track).
  expect((await lines(app)).some((l) => l.includes("♥"))).toBe(false);
  await app.keyboard.press("enter");
  await app.keyboard.press("escape");
  await app.waitFor("text:Todas as faixas · 6");
});
