// The bridge end to end: commands go to the engine thread in Rust, and its
// states come back to TSX through `onState`.
import { expect, open, test } from "nsh/test";

test("shows nothing playing at first", async () => {
  const app = await open("./src/Demo.tsx");
  expect(app.texts()).toContain("Nada tocando");
});

test("plays, advances the clock and pauses", async () => {
  const app = await open("./src/Demo.tsx");
  await app.press("Tocar");
  await app.waitFor("text:Maré Alta");
  await app.waitFor("text:0:01 / 3:58", { timeout: 4000 });
  await app.press("Pausar");
  await app.waitFor("Tocar");
});

test("skips to the next track", async () => {
  const app = await open("./src/Demo.tsx");
  await app.press("Tocar");
  await app.waitFor("text:Maré Alta");
  await app.press("Próxima");
  await app.waitFor("text:Janela Aberta");
});

test("says so when a folder has no music", async () => {
  const app = await open("./src/Demo.tsx");
  await app.press("Tocar uma pasta");
  await app.waitFor("text:Nenhuma música em /nonexistent");
});
