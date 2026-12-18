// The library window on the demo player and an in-memory library of
// fictitious tracks (`src/Demo.tsx`): Rust does the work behind every step.
import { expect, open, test } from "nsh/test";

const wide = { width: 1200, height: 800 };

test("lists every track and nothing plays at first", async () => {
  const app = await open("./src/Demo.tsx", wide);
  await app.waitFor("text:Maré Alta");
  expect(app.texts()).toContain("Nada tocando");
  expect(app.texts()).toContain("6 faixas · 21 min");
});

test("a row plays its list; the bar follows, pauses and skips", async () => {
  const app = await open("./src/Demo.tsx", wide);
  await app.press("label:Concreto e Flor, Os Paralelos");
  await app.waitFor("id:duration");
  await app.waitFor("text:3:21");
  await app.waitFor("text:0:01", { timeout: 4000 });
  await app.press("label:Pausar");
  await app.waitFor("label:Tocar");
  await app.press("label:Próxima");
  await app.waitFor("text:Domingo Lento");
});

test("search ignores accents and says when nothing matches", async () => {
  const app = await open("./src/Demo.tsx", wide);
  await app.type("label:Buscar por título, artista ou arquivo", "cafe");
  await app.waitFor("text:Café Frio");
  expect(app.texts()).not.toContain("Maré Alta");
  await app.type("label:Buscar por título, artista ou arquivo", "zzz");
  await app.waitFor("text:Nada encontrado");
});

test("a favorite shows in Favoritas", async () => {
  const app = await open("./src/Demo.tsx", wide);
  await app.waitFor("text:Avenida Sul");
  await app.press("label:Ações de Avenida Sul");
  await app.press("text:Favoritar");
  await app.press("label:Favoritas");
  await app.waitFor("text:Avenida Sul");
  expect(app.texts()).not.toContain("Maré Alta");
});

test("a new playlist from a track's menu, renamed, then deleted", async () => {
  const app = await open("./src/Demo.tsx", wide);
  await app.press("label:Ações de Maré Alta");
  await app.press("text:Adicionar à playlist");
  await app.press("text:Nova playlist…");
  await app.type("label:Nome", "Manhãs");
  await app.press("text:Criar");
  await app.press("label:Manhãs");
  await app.waitFor("text:1 faixa · 4 min");

  await app.press("label:Ações da playlist");
  await app.press("text:Renomear…");
  await app.clear("label:Nome");
  await app.type("label:Nome", "Domingo");
  await app.press("text:Renomear");
  await app.waitFor("label:Domingo");

  await app.press("label:Ações da playlist");
  await app.press("text:Excluir playlist…");
  await app.press("text:Excluir playlist");
  await app.waitFor("text:Todas as faixas");
  expect(app.texts()).not.toContain("Domingo");
});

test("a playlist needs a name", async () => {
  const app = await open("./src/Demo.tsx", wide);
  await app.press("label:Nova playlist");
  await app.press("text:Criar");
  await app.waitFor("text:A playlist precisa de um nome.");
});

test("folders browse into their subfolders", async () => {
  const app = await open("./src/Demo.tsx", wide);
  await app.press("label:Pastas");
  await app.press("label:Lívia Torres");
  await app.waitFor("text:Janela Aberta");
  expect(app.texts()).not.toContain("Café Frio");
  await app.press("label:Pasta de cima");
  await app.waitFor("text:Singles");
});

test("a narrow window keeps the sidebar's icons", async () => {
  const app = await open("./src/Demo.tsx", { width: 600, height: 800 });
  await app.waitFor("text:Maré Alta");
  expect(app.texts()).not.toContain("Playlists");
  await app.press("label:Favoritas");
  await app.waitFor("text:Nenhuma favorita ainda");
});

test("shuffle and repeat show their state and survive a restart", async () => {
  const app = await open("./src/Demo.tsx", wide);
  await app.press("label:Maré Alta, Lívia Torres");
  await app.press("label:Aleatório");
  await app.waitFor("label:Desligar aleatório");
  await app.press("label:Repetir tudo");
  await app.waitFor("label:Repetir esta faixa");
  await app.press("label:Repetir esta faixa");
  await app.waitFor("label:Não repetir");
  const saved = app.storage();
  expect(JSON.parse(saved["musico.player"])).toEqual({ volume: 1, shuffle: true, repeat: "one" });

  const again = await open("./src/Demo.tsx", { ...wide, storage: saved });
  await again.waitFor("label:Desligar aleatório");
  await again.waitFor("label:Não repetir");
});

test("the duplicates setting is kept between launches", async () => {
  const app = await open("./src/Demo.tsx", wide);
  await app.press("label:Configurações");
  await app.press("label:Não mostrar músicas repetidas");
  await app.waitFor("text:Listas");
  const saved = app.storage();
  expect(JSON.parse(saved["musico.library"])).toEqual({ hideDuplicates: true });
  const again = await open("./src/Demo.tsx", { ...wide, storage: saved });
  await again.press("label:Configurações");
  await again.press("label:Não mostrar músicas repetidas");
  await again.waitFor("text:Listas");
  expect(JSON.parse(again.storage()["musico.library"])).toEqual({ hideDuplicates: false });
});

test("the title bar setting is kept between launches", async () => {
  // Headless runs are not a desktop: the setting's row is not there.
  const app = await open("./src/Demo.tsx", { ...wide, storage: { "musico.window": JSON.stringify({ titleBar: "system" }) } });
  await app.waitFor("text:Maré Alta");
  expect(app.shows("label:Fechar")).toBe(false);
  expect(app.storage()["musico.window"]).toBe(JSON.stringify({ titleBar: "system" }));
});
