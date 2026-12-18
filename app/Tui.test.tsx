import { expect, open, test } from "nsh/test";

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
  const app = await open("./src/Demo.tsx", big);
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
  const app = await open("./src/Demo.tsx", big);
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

test("the sections are on 1 to 4 and the help on ?", async () => {
  const app = await open("./src/Demo.tsx", big);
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
  const app = await open("./src/Demo.tsx", big);
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press("enter");
  await app.keyboard.press("t");
  await app.waitFor("text:A seguir");
  await app.keyboard.press("escape");
  await app.waitFor("text:Todas as faixas · 6");
});

test("a narrow terminal shows only the list", async () => {
  const app = await open("./src/Demo.tsx", { width: 640, height: 480 });
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  expect(app.texts()).not.toContain("Biblioteca");
});

test("the sidebar's selection skips the group titles", async () => {
  const app = await open("./src/Demo.tsx", big);
  if (!(await terminal(app))) return;
  await app.waitFor("text:Maré Alta · Lívia Torres");
  await app.keyboard.press("tab");
  await app.keyboard.press("end");
  await app.keyboard.press("enter");
  await app.waitFor("text:Pastas da biblioteca");
  await app.keyboard.press("tab");
  await app.keyboard.press("home");
  await app.keyboard.press("enter");
  await app.waitFor("text:Todas as faixas · 6");
});

test("the selection follows the track that plays", async () => {
  const app = await open("./src/Demo.tsx", { width: 1120, height: 160 });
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
