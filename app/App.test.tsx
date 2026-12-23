// The library window on the demo player and an in-memory library of
// fictitious tracks (`src/Demo.tsx`): Rust does the work behind every step.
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

const wide = { width: 1200, height: 800 };

test("lists every track and nothing plays at first", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.waitFor("text:Maré Alta");
  expect(app.texts()).toContain("Nada tocando");
  expect(app.texts()).toContain("6 faixas · 21 min");
});

test("a row plays its list; the bar follows, pauses and skips", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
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
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.type("label:Buscar por título, artista ou arquivo", "cafe");
  await app.waitFor("text:Café Frio");
  expect(app.texts()).not.toContain("Maré Alta");
  await app.type("label:Buscar por título, artista ou arquivo", "zzz");
  await app.waitFor("text:Nada encontrado");
});

test("a favorite shows in Favoritas", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.waitFor("text:Avenida Sul");
  await app.press("label:Ações de Avenida Sul");
  await app.press("text:Favoritar");
  await app.press("label:Favoritas");
  await app.waitFor("text:Avenida Sul");
  expect(app.texts()).not.toContain("Maré Alta");
});

test("a new playlist from a track's menu, renamed, then deleted", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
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
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Nova playlist");
  await app.press("text:Criar");
  await app.waitFor("text:A playlist precisa de um nome.");
});

test("folders browse into their subfolders", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Pastas");
  await app.press("label:Lívia Torres");
  await app.waitFor("text:Janela Aberta");
  expect(app.texts()).not.toContain("Café Frio");
  await app.press("label:Pasta de cima");
  await app.waitFor("text:Singles");
});

test("a narrow window keeps the sidebar's icons", async () => {
  const app = await open("./src/Demo.tsx", pt({ width: 600, height: 800 }));
  await app.waitFor("text:Maré Alta");
  expect(app.texts()).not.toContain("Playlists");
  await app.press("label:Favoritas");
  await app.waitFor("text:Nenhuma favorita ainda");
});

test("shuffle and repeat show their state and survive a restart", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Maré Alta, Lívia Torres");
  await app.press("label:Aleatório");
  await app.waitFor("label:Desligar aleatório");
  await app.press("label:Repetir tudo");
  await app.waitFor("label:Repetir esta faixa");
  await app.press("label:Repetir esta faixa");
  await app.waitFor("label:Não repetir");
  const saved = app.storage();
  expect(JSON.parse(saved["musico.player"])).toEqual({ volume: 100, muted: false, shuffle: true, repeat: "one" });

  const again = await open("./src/Demo.tsx", pt({ ...wide, storage: saved }));
  await again.waitFor("label:Desligar aleatório");
  await again.waitFor("label:Não repetir");
});

test("the duplicates setting is kept between launches", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Configurações");
  await app.press("label:Não mostrar músicas repetidas");
  await app.waitFor("text:Listas");
  const saved = app.storage();
  expect(JSON.parse(saved["musico.library"])).toEqual({ hideDuplicates: true });
  const again = await open("./src/Demo.tsx", pt({ ...wide, storage: saved }));
  await again.press("label:Configurações");
  await again.press("label:Não mostrar músicas repetidas");
  await again.waitFor("text:Listas");
  expect(JSON.parse(again.storage()["musico.library"])).toEqual({ hideDuplicates: false });
});

test("the title bar setting is kept between launches", async () => {
  // Headless runs are not a desktop: the setting's row is not there.
  const app = await open("./src/Demo.tsx", pt({ ...wide, storage: { "musico.window": JSON.stringify({ titleBar: "system" }) } }));
  await app.waitFor("text:Maré Alta");
  expect(app.shows("label:Fechar")).toBe(false);
  expect(app.storage()["musico.window"]).toBe(JSON.stringify({ titleBar: "system" }));
});

test("the queue lists what comes next and can be changed", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Concreto e Flor, Os Paralelos");
  await app.press("label:Fila");
  await app.waitFor("text:4 faixas · 15 min");
  await app.press("label:Tirar Janela Aberta da fila");
  await app.waitFor("text:3 faixas · 11 min");
  await app.press("label:Domingo Lento, Lívia Torres >> nth=1");
  await app.waitFor("text:2 faixas · 8 min");
  await app.press("text:Limpar");
  await app.waitFor("text:Nada depois desta faixa.");
});

test("the now-playing page shows the track and goes back", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Maré Alta, Lívia Torres");
  await app.press("label:Tocando agora");
  await app.waitFor("text:Tocando de Todas as faixas");
  await app.press("id:now-playing >> label:Favoritar");
  await app.waitFor("id:now-playing >> label:Desfavoritar");
  await app.press("label:Voltar à biblioteca");
  await app.waitFor("id:now-playing", { state: "gone" });
});

test("the theme choice is kept between launches", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Configurações");
  await app.press("label:Claro");
  await app.waitFor("text:Aparência");
  expect(JSON.parse(app.storage()["musico.appearance"])).toEqual({ scheme: "light", primary: "blue", coverAccent: true, coverBackdrop: true });
});

test("the app colour is picked in the settings and kept", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Configurações");
  await app.press("label:Cor do app");
  await app.press("text:Violeta");
  await app.waitUntil(() => JSON.parse(app.storage()["musico.appearance"] ?? "{}").primary === "violet");
});

test("the cover backdrop can be turned off, and that is kept", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Configurações");
  await app.press("label:Fundo da capa");
  await app.waitUntil(() => JSON.parse(app.storage()["musico.appearance"] ?? "{}").coverBackdrop === false);
});

test("a queued track dragged to the top plays next", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Avenida Sul, Os Paralelos");
  await app.press("label:Fila");
  await app.waitFor("text:6 faixas · 21 min");
  // The queue's rows come after the library's: each label's second view.
  const firstNext = () => {
    const texts = app.texts();
    return texts[texts.indexOf("Limpar") + 1];
  };
  expect(firstNext()).toBe("Café Frio");
  await app.drag("label:Maré Alta, Lívia Torres >> nth=1", "label:Café Frio, Bruna Sato >> nth=1", { hold: 600 });
  await app.wait(300);
  await app.waitFor("text:Maré Alta");
  expect(firstNext()).toBe("Maré Alta");
});

test("with nothing chosen, play plays the list on screen from the top", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Favoritas");
  expect(app.enabled("label:Tocar")).toBe(false);
  await app.press("label:Todas as faixas");
  await app.press("label:Tocar");
  await app.waitFor("label:Pausar");
  await app.waitFor("text:Avenida Sul");
  expect(app.texts().filter((t) => t === "Avenida Sul").length).toBe(2);
});

test("with nothing chosen and shuffle on, play starts at any track", async () => {
  // Each try starts at the first of the 6 tracks by chance 1 time in 6.
  let first = true;
  for (let i = 0; i < 10 && first; i++) {
    const app = await open("./src/Demo.tsx", pt(wide));
    await app.press("label:Aleatório");
    await app.press("label:Tocar");
    await app.waitFor("label:Pausar");
    first = app.texts().filter((t) => t === "Avenida Sul").length === 2;
  }
  expect(first).toBe(false);
});

test("a track's menu shows its details", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Ações de Café Frio");
  await app.press("label:Detalhes…");
  await app.waitFor("text:Detalhes da faixa");
  await app.waitFor("text:2:54");
  // The demo's tracks have no files: what the library knows, and a note.
  await app.waitFor("text:Não foi possível ler o arquivo.");
  await app.press("label:Fechar");
  await app.waitFor("text:Detalhes da faixa", { state: "gone" });
});

test("muting keeps the level, and both are kept between launches", async () => {
  const app = await open("./src/Demo.tsx", pt({ ...wide, storage: { "musico.player": JSON.stringify({ volume: 40, muted: false, shuffle: false, repeat: "off" }) } }));
  await app.waitFor("label:Silenciar");
  await app.press("label:Silenciar");
  await app.waitFor("label:Ativar som");
  await app.waitUntil(() => JSON.parse(app.storage()["musico.player"] ?? "{}").muted === true);
  expect(JSON.parse(app.storage()["musico.player"]).volume).toBe(40);
  await app.press("label:Ativar som");
  await app.waitFor("label:Silenciar");
});

test("a muted player opens muted, an old saved 0 opens at full volume", async () => {
  const muted = await open("./src/Demo.tsx", pt({ ...wide, storage: { "musico.player": JSON.stringify({ volume: 0.4, muted: true, shuffle: false, repeat: "off" }) } }));
  await muted.waitFor("label:Ativar som");
  const old = await open("./src/Demo.tsx", pt({ ...wide, storage: { "musico.player": JSON.stringify({ volume: 0, shuffle: false, repeat: "off" }) } }));
  await old.waitFor("label:Silenciar");
  // Earlier versions kept the level from 0 to 1: it is read in hundredths now.
  const legacy = await open("./src/Demo.tsx", pt({ ...wide, storage: { "musico.player": JSON.stringify({ volume: 0.4, muted: false, shuffle: false, repeat: "off" }) } }));
  await legacy.waitUntil(() => JSON.parse(legacy.storage()["musico.player"] ?? "{}").volume === 40);
});

test("a narrow window keeps the queue: it opens over the list and Escape closes it", async () => {
  const app = await open("./src/Demo.tsx", pt({ width: 700, height: 700 }));
  await app.press("label:Avenida Sul, Os Paralelos");
  await app.press("label:Fila");
  await app.waitFor("text:A seguir");
  await app.keyboard.press("escape");
  await app.waitFor("text:A seguir", { state: "gone" });
});

test("the tiny bar's track opens the page with every control", async () => {
  const app = await open("./src/Demo.tsx", pt({ width: 400, height: 760 }));
  await app.press("label:Avenida Sul, Os Paralelos");
  expect(app.shows("label:Posição")).toBe(false);
  await app.press("label:Tocando agora: Avenida Sul");
  await app.waitFor("id:now-playing");
  for (const control of ["Posição", "Volume", "Aleatório", "Repetir tudo", "Favoritar"]) {
    expect(app.shows(`id:now-playing >> label:${control}`)).toBe(true);
  }
});

test("favoriting a track keeps the list where it was scrolled", async () => {
  const app = await open("./src/Demo.tsx", pt({ width: 1200, height: 460 }));
  const row = "label:Maré Alta, Lívia Torres";
  await app.waitFor(row);
  await app.scroll(row, 200);
  await app.wait(300);
  const before = app.layout(row)!.y;
  await app.press(`${row} >> label:Favoritar`);
  await app.waitFor(`${row} >> label:Remover das favoritas`);
  await app.wait(300);
  expect(app.layout(row)!.y).toBe(before);
});

test("coming back to a list shows the track that plays", async () => {
  const app = await open("./src/Demo.tsx", pt({ width: 1200, height: 460 }));
  const row = "label:Maré Alta, Lívia Torres";
  await app.waitFor(row);
  await app.scroll(row, 200);
  await app.press(row);
  await app.wait(300);
  const inSight = () => {
    const at = app.layout(row);
    return !!at && at.y >= 0 && at.y + at.height <= 460 - 72;
  };
  for (const away of ["label:Configurações", "label:Favoritas"]) {
    await app.press(away);
    await app.wait(400);
    await app.press("label:Todas as faixas");
    await app.waitFor("label:Avenida Sul, Os Paralelos");
    await app.wait(400);
    expect(inSight()).toBe(true);
  }
});

test("on an English system the app is in English", async () => {
  const app = await open("./src/Demo.tsx", { ...wide, locale: "en-US" });
  await app.waitFor("text:Maré Alta");
  expect(app.texts()).toContain("Nothing playing");
  expect(app.texts()).toContain("6 tracks · 21 min");
  expect(app.texts()).toContain("All tracks");
});

test("the language picked in the settings applies at once and is kept", async () => {
  const app = await open("./src/Demo.tsx", pt(wide));
  await app.press("label:Configurações");
  await app.press("label:Idioma");
  await app.press("text:English");
  await app.waitFor("text:Library folders");
  expect(app.storage()["musico.language"]).toBe("en");
  const again = await open("./src/Demo.tsx", pt({ ...wide, storage: app.storage() }));
  await again.waitFor("text:Nothing playing");
});
