// The library in a terminal (`platform.idiom === "terminal"`): the same
// store, player and dialogs as the window, laid out for the keyboard and the
// cell grid, as .ui-studio's TUI pages draw it. Tabs on top, the sidebar,
// the list and the queue as framed panes, the player in two lines and the
// keys that matter in the last one.
import { computed, effect, Image, keymap, signal, Text, untracked, View, windowSize, type InputRef } from "nsh";
import { Input } from "nsh/base";
import { quit } from "../quit";
import type { LibraryTrack } from "musico-nshm";
import { FAVORITES, sameSection, type Section, type Store } from "../store";
import { dialog, Dialogs } from "../screens/dialogs";
import { clock, count } from "../screens/format";
import { Settings } from "../screens/Settings";
import { Rows, tone } from "./Rows";
import { t as tr } from "nsh/i18n";

type Pane = "side" | "main" | "queue";

/** One choice of a popup list (`Pick`). */
interface Choice {
  label: string;
  run: () => void;
}

/** A sidebar row: a section to open, or a group's title (which the selection skips). */
type SideEntry = { label: string; right?: string; section?: Section; heading?: boolean };

/** A main-pane row: a subfolder to open, the folder above, or a track. */
type MainItem =
  | { kind: "folder"; name: string; path: string; tracks: number }
  | { kind: "up"; path: string }
  | { kind: "track"; track: LibraryTrack; at: number };

/** `/home/name/…` as `~/…`. */
const tilde = (path: string) => path.replace(/^\/home\/[^/]+/, "~");
const parent = (path: string) => path.slice(0, path.lastIndexOf("/")) || "/";

/** Cells across the window (8 points each). */
const columns = () => Math.floor(windowSize().width / 8);

export function TuiScreen(props: { store: Store }) {
  const store = props.store;
  const pane = signal<Pane>("main");
  const sideAt = signal(1);
  const mainAt = signal(0);
  const queueAt = signal(0);
  const help = signal(false);
  const pick = signal<{ title: string; choices: Choice[] } | null>(null);
  let search: InputRef | undefined;
  // The search field is a focus stop only while it is being typed in, so Tab
  // never lands on it and "/" can still focus it.
  const searching = signal(false);

  const favorites = () => store.playlists().find((p) => p.favorites);
  const side = computed<SideEntry[]>(() => {
    const first = store.folders()[0];
    const lists = store.playlists().filter((p) => !p.favorites);
    return [
      { label: tr("sections.library"), heading: true },
      { label: tr("sections.all"), right: String(store.allCount()), section: { kind: "all" } },
      { label: tr("sections.folders"), section: first ? { kind: "folder", path: first.path } : { kind: "settings" } },
      { label: tr("sections.favorites"), right: String(favorites()?.tracks ?? 0), section: { kind: "favorites" } },
      ...(lists.length ? [{ label: "", heading: true }, { label: tr("sections.playlists"), heading: true }] : []),
      ...lists.map((p) => ({ label: p.name, right: String(p.tracks), section: { kind: "playlist", id: p.id } as Section })),
      { label: "", heading: true },
      { label: tr("sections.settings"), section: { kind: "settings" } },
    ];
  });

  const tracks = () => store.tracks() ?? [];
  const items = computed<MainItem[]>(() => {
    const s = store.section();
    const list: MainItem[] = tracks().map((track, at) => ({ kind: "track", track, at }));
    if (s.kind !== "folder") return list;
    const root = store.folders().some((f) => f.path === s.path);
    const subs: MainItem[] = store.subfolders().map((f) => ({ kind: "folder", name: f.name, path: f.path, tracks: f.tracks }));
    return [...(root ? [] : [{ kind: "up", path: parent(s.path) } as MainItem]), ...subs, ...list];
  });

  // When the playing track changes (not on each tick of its position), the
  // list's selection goes to its row, which scrolls into sight.
  let shown = untracked(() => store.playerState().path);
  effect(() => {
    const path = store.playerState().path;
    if (path === shown) return;
    shown = path;
    untracked(() => {
      const index = items().findIndex((it) => it.kind === "track" && it.track.path === path);
      if (index >= 0) mainAt.set(index);
    });
  });

  // A section just opened, once its rows are loaded, starts at the playing
  // track, or at its first row.
  let placed: Section | undefined;
  effect(() => {
    const s = store.section();
    if (s === placed || store.tracksSection() !== JSON.stringify(s)) return;
    if (s.kind === "folder" && store.subfolders.loading()) return;
    placed = s;
    untracked(() => {
      const path = store.playerState().path;
      const index = path ? items().findIndex((it) => it.kind === "track" && it.track.path === path) : -1;
      mainAt.set(Math.max(0, index));
    });
  });

  const title = () => {
    const s = store.section();
    if (store.query().trim()) return tr("tui.searchFor", { query: store.query().trim() });
    if (s.kind === "all") return tr("sections.all");
    if (s.kind === "favorites") return tr("sections.favorites");
    if (s.kind === "settings") return tr("sections.settings");
    if (s.kind === "folder") return tilde(s.path);
    return store.playlists().find((p) => p.id === s.id)?.name ?? tr("sections.playlist");
  };

  /** The track the keys act on: the selected row's, else the one playing. */
  const target = (): LibraryTrack | undefined => {
    if (pane() === "queue") return store.upcoming()[queueAt()];
    if (pane() === "main") {
      const it = items()[mainAt()];
      if (it?.kind === "track") return it.track;
    }
    return store.current();
  };

  const open = (s: Section) => {
    store.open(s);
    mainAt.set(0);
  };
  const activate = () => {
    if (pane() === "side") {
      const e = side()[sideAt()];
      if (e?.section) {
        open(e.section);
        pane.set("main");
      }
    } else if (pane() === "queue") {
      store.playUpcoming(queueAt());
      queueAt.set(0);
    } else {
      const it = items()[mainAt()];
      if (!it) return;
      if (it.kind === "track") store.play(tracks(), it.at);
      else open({ kind: "folder", path: it.path });
    }
  };
  const move = (by: number) => {
    const [at, n] =
      pane() === "side" ? [sideAt, side().length] : pane() === "queue" ? [queueAt, store.upcoming().length] : [mainAt, items().length];
    if (!n) return;
    let to = Math.max(0, Math.min(n - 1, at() + by));
    // The sidebar's group titles are not rows to select.
    if (pane() === "side" && side()[to]?.heading) {
      const step = by < 0 ? -1 : 1;
      const near = (dir: number) => {
        for (let i = to; i >= 0 && i < n; i += dir) if (!side()[i].heading) return i;
        return -1;
      };
      to = near(step) >= 0 ? near(step) : near(-step);
      if (to < 0) return;
    }
    at.set(to);
  };
  /** Under 100 columns one pane fills the width: the list, the sections (Tab) or the queue (q). */
  const narrow = () => columns() < 100;
  const panes = (): Pane[] => (store.queueOpen() ? ["side", "main", "queue"] : ["side", "main"]);
  const shows = (p: Pane) => !narrow() || pane() === p;
  /** In the settings the app lets go of Tab, Enter and the arrows: they reach its controls. */
  const inSettings = () => pane() === "main" && store.section().kind === "settings";
  const toggleQueue = () => {
    if (store.queueOpen() && (pane() === "queue" || !narrow())) {
      store.queueOpen.set(false);
      if (pane() === "queue") pane.set("main");
    } else {
      store.queueOpen.set(true);
      if (narrow()) pane.set("queue");
    }
  };
  const moveInQueue = (by: number) => {
    const from = queueAt();
    const to = from + by;
    if (pane() !== "queue" || to < 0 || to >= store.upcoming().length) return;
    store.moveUpcoming(from, to);
    queueAt.set(to);
  };
  const cycle = (by: number) => {
    const all = panes();
    pane.set(all[(all.indexOf(pane()) + by + all.length) % all.length]);
  };
  const addTo = (t: LibraryTrack) =>
    pick.set({
      title: tr("tui.addTo", { title: t.title }),
      choices: [
        ...store.playlists().map((p) => ({ label: p.favorites ? tr("sections.favorites") : p.name, run: () => void store.addToPlaylist(p.id, [t.id]) })),
        { label: tr("tui.newPlaylist"), run: () => dialog.set({ kind: "new-playlist", tracks: [t.id] }) },
      ],
    });
  const playlistMenu = () => {
    const s = store.section();
    if (s.kind !== "playlist" || s.id === FAVORITES) return;
    const p = store.playlists().find((x) => x.id === s.id);
    if (!p) return;
    pick.set({
      title: p.name,
      choices: [
        { label: tr("common.play"), run: () => tracks().length && store.play(tracks(), 0) },
        { label: tr("common.rename"), run: () => dialog.set({ kind: "rename-playlist", id: p.id, name: p.name }) },
        { label: tr("common.deletePlaylist"), run: () => dialog.set({ kind: "delete-playlist", id: p.id, name: p.name }) },
      ],
    });
  };
  const sectionAt = (n: number) => {
    const all = side();
    const kind = ["all", "folder", "favorites", "playlist"][n - 1];
    const e = all.find((x) => x.section?.kind === kind);
    if (e?.section) open(e.section);
    pane.set("main");
  };

  /** The library's keys, there only while no dialog or popup has them. */
  function LibraryKeys(props: { settings?: boolean }) {
    const listKeys: Record<string, () => void> = {
        up: () => move(-1),
        k: () => move(-1),
        down: () => move(1),
        j: () => move(1),
        pageup: () => move(-10),
        pagedown: () => move(10),
        home: () => move(-1e9),
        g: () => move(-1e9),
        end: () => move(1e9),
        "shift+g": () => move(1e9),
        enter: activate,
        tab: () => cycle(1),
        "shift+tab": () => cycle(-1),
        space: () => store.toggle(),
    };
    keymap.bind(props.settings ? {} : listKeys, { when: "notEditing" });
    keymap.bind(
      {
        n: () => store.player.next(),
        p: () => store.player.previous(),
        left: () => store.player.seek(Math.max(0, store.playerState().position - 5)),
        right: () => store.player.seek(store.playerState().position + 5),
        plus: () => store.setVolume(Math.min(1, store.level() + 0.05)),
        "shift+plus": () => store.setVolume(Math.min(1, store.level() + 0.05)),
        minus: () => store.setVolume(Math.max(0.05, store.level() - 0.05)),
        0: () => store.toggleMute(),
        s: () => store.toggleShuffle(),
        r: () => store.cycleRepeat(),
        f: () => {
          const t = target();
          if (t) void store.toggleFavorite(t.id);
        },
        a: () => {
          const t = target();
          if (t) addTo(t);
        },
        i: () => {
          const t = target();
          if (t) dialog.set({ kind: "track-details", track: t });
        },
        x: () => {
          const s = store.section();
          if (pane() === "queue") store.removeUpcoming(queueAt());
          else if (pane() === "main" && s.kind === "playlist" && s.id !== FAVORITES) {
            const it = items()[mainAt()];
            if (it?.kind === "track") void store.removeFromPlaylist(s.id, it.at);
          }
        },
        m: playlistMenu,
        "shift+n": () => dialog.set({ kind: "new-playlist", tracks: [] }),
        q: toggleQueue,
        "shift+k": () => moveInQueue(-1),
        "shift+j": () => moveInQueue(1),
        "shift+c": () => store.clearUpcoming(),
        ",": () => {
          open({ kind: "settings" });
          pane.set("main");
        },
        o: () => dialog.set({ kind: "add-folder" }),
        t: () => store.current() && store.view.set("now-playing"),
        "shift+/": () => help.set(true),
        "/": () => {
          searching.set(true);
          queueMicrotask(() => search?.focus());
        },
        backspace: () => {
          const s = store.section();
          if (s.kind === "folder" && !store.folders().some((f) => f.path === s.path)) open({ kind: "folder", path: parent(s.path) });
        },
        escape: () => {
          if (props.settings || (narrow() && pane() !== "main")) pane.set(props.settings ? "side" : "main");
          else if (store.query()) store.query.set("");
        },
        1: () => sectionAt(1),
        2: () => sectionAt(2),
        3: () => sectionAt(3),
        4: () => sectionAt(4),
        "shift+q": () => quit(store.player),
      },
      { when: "notEditing" },
    );
    return null;
  }

  const free = () => !dialog() && !help() && !pick();

  return (
    <View class="flex-1 bg-background">
      <Tabs store={store} side={side()} searchRef={(r) => (search = r)}
        searching={searching()}
        onSearched={() => {
          searching.set(false);
          pane.set("main");
        }}
      />
      {store.view() === "now-playing" && store.current() ? (
        <NowPlayingTui store={store} />
      ) : (
        <View class="min-h-0 flex-1 flex-row">
          {!shows("side") ? null : (
          <Frame title={narrow() ? tr("tui.sections") : ""} active={pane() === "side"} class={narrow() ? "min-w-0 flex-1" : "w-56"}>
            <Rows
              label={tr("sections.library")}
              items={side()}
              selected={sideAt()}
              active={pane() === "side"}
              keyOf={(e, i) => `${i}:${e.label}`}
              onPress={(i) => {
                sideAt.set(i);
                pane.set("side");
                activate();
              }}
            >
              {(e, _i, on) => {
                if (e().heading) return <Text class="text-muted-foreground">{e().label || " "}</Text>;
                const here = () => !!e().section && sameSection(store.section(), e().section!);
                const c = (normal: string) => tone(on(), pane() === "side", normal);
                return (
                  <>
                    <Text class={c(here() ? "font-bold text-foreground" : "text-foreground")}>{here() ? "› " : "  "}</Text>
                    <Text class={`min-w-0 flex-1 ${c(here() ? "font-bold text-foreground" : "text-foreground")}`} style={{ numberOfLines: 1 }}>
                      {e().label}
                    </Text>
                    {e().right ? <Text class={c("text-muted-foreground")}>{` ${e().right}`}</Text> : null}
                  </>
                );
              }}
            </Rows>
          </Frame>
          )}
          {!shows("main") ? null : (
          <Frame title={store.section().kind === "settings" ? title() : `${title()} · ${tracks().length}`} active={pane() === "main"} class="min-w-0 flex-1">
            {!store.folders().length && store.section().kind !== "settings" ? (
              <FirstRun />
            ) : store.section().kind === "settings" ? (
              <Settings store={store} />
            ) : (
              <MainList store={store} items={items()} selected={mainAt()} active={pane() === "main"} onPress={(i) => {
                mainAt.set(i);
                pane.set("main");
                activate();
              }} />
            )}
          </Frame>
          )}
          {store.queueOpen() && shows("queue") ? (
            <Frame title={tr("tui.queueTitle", { n: store.upcoming().length })} active={pane() === "queue"} class={narrow() ? "min-w-0 flex-1" : "w-72"}>
              {store.current() ? (
                <Text class="font-bold text-primary" style={{ numberOfLines: 1 }}>{`▸ ${store.current()!.title}`}</Text>
              ) : null}
              <Rows
                label={tr("common.upNext")}
                items={store.upcoming()}
                selected={queueAt()}
                active={pane() === "queue"}
                keyOf={(t, i) => `${t.id}:${i}`}
                onPress={(i) => {
                  queueAt.set(i);
                  pane.set("queue");
                }}
              >
                {(t, i, on) => (
                  <>
                    <Text class={tone(on(), pane() === "queue", "text-muted-foreground")}>{`${String(i() + 1).padStart(2)}  `}</Text>
                    <Text class={`min-w-0 flex-1 ${tone(on(), pane() === "queue", "text-foreground")}`} style={{ numberOfLines: 1 }}>
                      {t().title}
                    </Text>
                    <Text class={tone(on(), pane() === "queue", "text-muted-foreground")}>{` ${clock(t().duration)}`}</Text>
                  </>
                )}
              </Rows>
            </Frame>
          ) : null}
        </View>
      )}
      <Status store={store} />
      {store.view() === "now-playing" && store.current() ? null : <Bar store={store} />}
      <Footer keys={store.view() === "now-playing" ? PLAYING_KEYS() : inSettings() ? SETTINGS_KEYS() : pane() === "queue" ? QUEUE_KEYS() : narrow() ? NARROW_KEYS() : LIBRARY_KEYS()} />
      {free() && store.view() !== "now-playing" ? inSettings() ? <LibraryKeys settings /> : <LibraryKeys /> : null}
      {help() ? <Help onClose={() => help.set(false)} /> : null}
      {pick() ? <Pick title={pick()!.title} choices={pick()!.choices} onClose={() => pick.set(null)} /> : null}
      <Dialogs store={store} />
    </View>
  );
}

/** A pane: a box in lines, its title on the top line, bold while it has the keys. */
function Frame(props: { title: string; active: boolean; class?: string; children: import("nsh").JSX.Element }) {
  return (
    <View class={`rounded-none border px-1 py-0 ${props.active ? "border-primary" : "border-muted-foreground"} ${props.class ?? ""}`}>
      {props.title ? (
        <Text class={`font-bold ${props.active ? "text-primary" : "text-foreground"}`} style={{ numberOfLines: 1 }}>
          {props.title}
        </Text>
      ) : null}
      <View class="min-h-0 flex-1">{props.children}</View>
    </View>
  );
}

function Tabs(props: {
  store: Store;
  side: SideEntry[];
  searchRef: (r: InputRef) => void;
  searching: boolean;
  onSearched: () => void;
}) {
  const store = props.store;
  const s = () => store.section().kind;
  const tab = (n: number, label: string, on: boolean) => (
    <Text class={on ? "font-bold text-primary underline" : "text-foreground"}>
      <Text class="text-muted-foreground">{`${n} `}</Text>
      {label}
      {"  "}
    </Text>
  );
  return (
    <View class="flex-row items-center">
      <Text class="bg-primary px-1 font-bold text-primary-foreground">{" musico "}</Text>
      <Text>{"  "}</Text>
      {tab(1, tr("tui.tracks"), s() === "all")}
      {tab(2, tr("sections.folders"), s() === "folder")}
      {tab(3, tr("sections.favorites"), s() === "favorites")}
      {tab(4, tr("sections.playlists"), s() === "playlist")}
      <View class="flex-1" />
      <Text class="text-muted-foreground">{"/ "}</Text>
      <Input
        ref={props.searchRef}
        class="w-[200px] text-foreground"
        value={store.query()}
        placeholder={tr("tui.search")}
        focusable={props.searching}
        accessibilityLabel={tr("tui.searchLabel")}
        onChange={(e: { value: string }) => {
          store.query.set(e.value);
          if (store.section().kind !== "all") store.open({ kind: "all" });
        }}
        onSubmit={props.onSearched}
        onKeyPress={(e: { key: string }) => {
          if (e.key === "Escape") props.onSearched();
        }}
      />
    </View>
  );
}

function MainList(props: { store: Store; items: MainItem[]; selected: number; active: boolean; onPress: (i: number) => void }) {
  const store = props.store;
  const wide = () => columns() >= 110;
  return (
    <>
      <View class="flex-row">
        <Text class="text-muted-foreground">{"     #  "}</Text>
        <Text class="min-w-0 flex-1 text-muted-foreground">{tr("tui.title")}</Text>
        {wide() ? <Text class="w-[208px] text-muted-foreground">{tr("tui.folder")}</Text> : null}
        <Text class="text-muted-foreground">{`   ${tr("tui.length")}`}</Text>
      </View>
      {props.items.length ? null : (
        <Text class="text-muted-foreground">{store.query().trim() ? tr("tui.notFound") : tr("tui.noTracks")}</Text>
      )}
      <Rows
        label={tr("tui.tracks")}
        items={props.items}
        selected={props.selected}
        active={props.active}
        keyOf={(it, i) => (it.kind === "track" ? `t${it.track.id}:${i}` : `f${it.kind}:${"path" in it ? it.path : i}`)}
        onPress={props.onPress}
      >
        {(it, _i, on) => {
          const c = (normal: string) => tone(on(), props.active, normal);
          const item = it();
          if (item.kind !== "track") {
            return (
              <>
                <Text class={c("text-muted-foreground")}>{"        "}</Text>
                <Text class={`min-w-0 flex-1 ${c("text-foreground")}`} style={{ numberOfLines: 1 }}>
                  {item.kind === "up" ? "▴ .." : `▸ ${item.name}`}
                </Text>
                {item.kind === "folder" ? <Text class={c("text-muted-foreground")}>{count(item.tracks)}</Text> : null}
              </>
            );
          }
          const t = item.track;
          const playing = () => store.playerState().path === t.path && store.playerState().status !== "stopped";
          return (
            <>
              <Text class={c("text-primary")}>{playing() ? " ▶ " : "   "}</Text>
              <Text class={c("text-muted-foreground")}>{`${String(item.at + 1).padStart(3)}  `}</Text>
              <Text class={`min-w-0 flex-1 ${c(playing() ? "font-bold text-primary" : "text-foreground")}`} style={{ numberOfLines: 1 }}>
                {t.artist ? `${t.title} · ${t.artist}` : t.title}
              </Text>
              {wide() ? (
                <Text class={`w-[208px] ${c("text-muted-foreground")}`} style={{ numberOfLines: 1 }}>
                  {` ${tilde(parent(t.path))}`}
                </Text>
              ) : null}
              <Text class={c("text-primary")}>{t.favorite ? " ♥" : "  "}</Text>
              <Text class={c("text-muted-foreground")}>{clock(t.duration).padStart(6)}</Text>
            </>
          );
        }}
      </Rows>
    </>
  );
}

/** The position as a line of cells: time, the played part in the accent, the length. */
function Progress(props: { store: Store; width: number }) {
  const st = () => props.store.playerState();
  const done = () => (st().duration ? Math.min(props.width, Math.round((st().position / st().duration) * props.width)) : 0);
  return (
    <View class="flex-row">
      <Text class="text-muted-foreground">{clock(st().position).padStart(6) + " "}</Text>
      <Text class="text-primary">{"━".repeat(done())}</Text>
      <Text class="text-muted-foreground">{"─".repeat(Math.max(0, props.width - done()))}</Text>
      <Text class="text-muted-foreground">{" " + clock(st().duration)}</Text>
    </View>
  );
}

/** The player in two lines: the track, then the position, the modes and the volume. */
function Bar(props: { store: Store }) {
  const store = props.store;
  const st = () => store.playerState();
  const t = () => store.current();
  const width = () => Math.max(10, columns() - 36);
  const repeat = () => (st().repeat === "one" ? "↻1" : st().repeat === "all" ? "↻" : " ");
  return (
    <View>
      <View class="flex-row">
        {t() ? (
          <>
            <Text class="text-primary">{st().status === "playing" ? "▶ " : "‖ "}</Text>
            <Text class="font-bold text-foreground" style={{ numberOfLines: 1 }}>{t()!.title}</Text>
            {t()!.artist ? <Text class="text-muted-foreground" style={{ numberOfLines: 1 }}>{` — ${t()!.artist}`}</Text> : null}
            <Text class="text-primary">{t()!.favorite ? "  ♥" : ""}</Text>
          </>
        ) : (
          <Text class="text-muted-foreground">{tr("tui.nothingPlaying")}</Text>
        )}
      </View>
      <View class="flex-row">
        <Progress store={store} width={width()} />
        <Text class={st().shuffle ? "text-primary" : "text-muted-foreground"}>{st().shuffle ? "  ⤨" : "   "}</Text>
        <Text class={st().repeat !== "off" ? "text-primary" : "text-muted-foreground"}>{` ${repeat().padEnd(2)}`}</Text>
        <Text class="text-muted-foreground">{`  ${store.muted() ? tr("tui.muted") : tr("tui.volume", { n: Math.round(store.level() * 100) })}`}</Text>
      </View>
    </View>
  );
}

// The footers' keys, a function each so they follow the language shown.
const LIBRARY_KEYS = (): [string, string][] => [
  [tr("keys.space"), tr("keys.play")],
  ["n", tr("keys.next")],
  ["p", tr("keys.previous")],
  ["f", tr("keys.favorite")],
  ["a", tr("keys.add")],
  ["q", tr("keys.queue")],
  ["?", tr("keys.help")],
  ["Q", tr("keys.quit")],
];
const PLAYING_KEYS = (): [string, string][] => [
  [tr("keys.space"), tr("keys.pause")],
  ["n p", tr("keys.track")],
  ["← →", "5 s"],
  ["+ -", tr("keys.volume")],
  ["s r", tr("keys.modes")],
  ["esc", tr("keys.back")],
];

const NARROW_KEYS = (): [string, string][] => [
  [tr("keys.space"), tr("keys.play")],
  ["tab", tr("keys.sections")],
  ["q", tr("keys.queue")],
  ["/", tr("keys.search")],
  ["?", tr("keys.help")],
];
const QUEUE_KEYS = (): [string, string][] => [
  ["enter", tr("keys.play")],
  ["x", tr("keys.remove")],
  ["K J", tr("keys.move")],
  ["C", tr("keys.clear")],
  ["q", tr("keys.close")],
];
const SETTINGS_KEYS = (): [string, string][] => [
  ["tab", tr("keys.nextControl")],
  ["enter", tr("keys.activate")],
  ["o", tr("keys.addFolder")],
  ["esc", tr("keys.back")],
  ["?", tr("keys.help")],
];

/** One line over the player while something needs saying: a scan's progress or what went wrong. */
function Status(props: { store: Store }) {
  const scan = props.store.scan;
  const bar = () => {
    const share = scan().total ? scan().done / scan().total : 0;
    const filled = Math.round(share * 24);
    return "█".repeat(filled) + "░".repeat(24 - filled);
  };
  return (
    <>
      {props.store.notice() ? (
        <Text class="px-1 text-destructive" style={{ numberOfLines: 1 }}>{`! ${props.store.notice()}`}</Text>
      ) : scan().scanning ? (
        <Text class="px-1 text-primary" style={{ numberOfLines: 1 }} testID="scan">
          {`⟳ ${tr("tui.scanning")}  ${bar()}  ${scan().done}/${scan().total}`}
        </Text>
      ) : null}
    </>
  );
}

/** With no folder included: what to do first. */
function FirstRun() {
  return (
    <View class="gap-1 px-1 pt-1">
      <Text class="font-bold text-foreground">{tr("tui.firstTitle")}</Text>
      <Text class="text-muted-foreground">{tr("tui.firstBody")}</Text>
      <Text>
        <Text class="bg-muted font-bold text-foreground"> o </Text>
        <Text class="text-muted-foreground">{` ${tr("keys.addFolder")}`}</Text>
      </Text>
    </View>
  );
}

function Footer(props: { keys: [string, string][] }) {
  return (
    <View class="flex-row overflow-hidden">
      {props.keys.map(([k, label]) => (
        <Text class="shrink-0" style={{ numberOfLines: 1 }}>
          <Text class="bg-muted font-bold text-foreground">{` ${k} `}</Text>
          <Text class="text-muted-foreground">{` ${label}  `}</Text>
        </Text>
      ))}
    </View>
  );
}

const HELP = (): [string, string][] => [
  [tr("keys.space"), tr("help.toggle")],
  ["n  p", tr("help.skip")],
  ["←  →", tr("help.seek")],
  ["+  -  0", tr("help.volume")],
  ["s  r", tr("help.modes")],
  ["f", tr("help.favorite")],
  ["a", tr("help.add")],
  ["i", tr("help.details")],
  ["x", tr("help.remove")],
  ["K  J  C", tr("help.queue")],
  ["enter", tr("help.enter")],
  ["↑ ↓  j k", tr("help.select")],
  ["tab", tr("help.tab")],
  ["1 2 3 4", tr("help.sections")],
  [",  o", tr("help.settings")],
  ["/", tr("help.search")],
  ["q", tr("help.showQueue")],
  ["t", tr("help.nowPlaying")],
  ["m  N", tr("help.playlist")],
  ["Q", tr("help.quit")],
];

/** A box over the screen, closed by Escape; it takes the keys while open. */
function Popup(props: { title: string; width: number; onClose: () => void; children: import("nsh").JSX.Element }) {
  keymap.bind("escape", props.onClose);
  return (
    <View class="absolute inset-0 items-center justify-center">
      <View class="rounded-none border border-primary bg-background px-2 py-3" style={{ width: props.width * 8 }}>
        <Text class="font-bold text-primary">{props.title}</Text>
        {props.children}
      </View>
    </View>
  );
}

function Help(props: { onClose: () => void }) {
  keymap.bind("shift+/", props.onClose);
  return (
    <Popup title={tr("tui.shortcuts")} width={64} onClose={props.onClose}>
      {HELP().map(([k, d]) => (
        <View class="flex-row">
          <Text class="w-[96px] font-bold text-primary">{k}</Text>
          <Text class="text-foreground">{d}</Text>
        </View>
      ))}
      <Text class="text-muted-foreground">{" "}</Text>
      <Text class="text-muted-foreground">{tr("tui.escClose")}</Text>
    </Popup>
  );
}

/** A popup list: arrows move, Enter runs the choice and closes. */
function Pick(props: { title: string; choices: Choice[]; onClose: () => void }) {
  const at = signal(0);
  const run = (i: number) => {
    // Read the choice before closing: closing clears what the props read.
    const choice = props.choices[i];
    props.onClose();
    choice?.run();
  };
  keymap.bind({
    up: () => at.set(Math.max(0, at() - 1)),
    k: () => at.set(Math.max(0, at() - 1)),
    down: () => at.set(Math.min(props.choices.length - 1, at() + 1)),
    j: () => at.set(Math.min(props.choices.length - 1, at() + 1)),
    enter: () => run(at()),
  });
  return (
    <Popup title={props.title} width={44} onClose={props.onClose}>
      {props.choices.map((c, i) => (
        <View class={at() === i ? "bg-primary" : ""} onPress={() => run(i)}>
          <Text class={at() === i ? "text-primary-foreground" : "text-foreground"} style={{ numberOfLines: 1 }}>
            {` ${c.label}`}
          </Text>
        </View>
      ))}
      <Text class="text-muted-foreground">{" "}</Text>
      <Text class="text-muted-foreground">{tr("tui.pickHint")}</Text>
    </Popup>
  );
}

/** The track playing, its cover and what comes next. */
function NowPlayingTui(props: { store: Store }) {
  const store = props.store;
  const at = signal(0);
  keymap.bind(
    {
      escape: () => store.view.set("library"),
      t: () => store.view.set("library"),
      space: () => store.toggle(),
      n: () => store.player.next(),
      p: () => store.player.previous(),
      left: () => store.player.seek(Math.max(0, store.playerState().position - 5)),
      right: () => store.player.seek(store.playerState().position + 5),
      s: () => store.toggleShuffle(),
      r: () => store.cycleRepeat(),
      f: () => store.current() && void store.toggleFavorite(store.current()!.id),
      plus: () => store.setVolume(Math.min(1, store.level() + 0.05)),
      "shift+plus": () => store.setVolume(Math.min(1, store.level() + 0.05)),
      minus: () => store.setVolume(Math.max(0.05, store.level() - 0.05)),
      0: () => store.toggleMute(),
      up: () => at.set(Math.max(0, at() - 1)),
      down: () => at.set(Math.min(store.upcoming().length - 1, at() + 1)),
      enter: () => {
        store.playUpcoming(at());
        at.set(0);
      },
    },
    { when: "notEditing" },
  );
  const t = () => store.current()!;
  const wide = () => columns() >= 100;
  const st = () => store.playerState();
  return (
    <View class={`min-h-0 flex-1 flex-row ${wide() ? "gap-6 px-8 pt-8" : "px-2 pt-2"}`}>
      {/* Under 100 columns the cover leaves the room to the track and what comes next. */}
      {!wide() ? null : store.largeCover() || t().cover ? (
        <Image src={`file://${store.largeCover() || t().cover}`} style={{ width: 320, height: 320, objectFit: "cover" }} />
      ) : (
        <View class="h-[320px] w-[320px] items-center justify-center bg-muted">
          <Text class="text-muted-foreground">♪</Text>
        </View>
      )}
      <View class="min-w-0 flex-1">
        <Text class="font-bold text-foreground">
          {t().title}
          <Text class="text-primary">{t().favorite ? "   ♥" : ""}</Text>
        </Text>
        <Text class="text-muted-foreground">{t().artist || " "}</Text>
        <Text class="text-muted-foreground" style={{ numberOfLines: 1 }}>{tilde(t().path)}</Text>
        <Text>{" "}</Text>
        <Progress store={store} width={Math.max(10, columns() - (wide() ? 68 : 16))} />
        <Text>{" "}</Text>
        <Text class="text-muted-foreground">
          {`⤨ ${tr("tui.shuffle")}: ${st().shuffle ? tr("tui.yes") : tr("tui.no")}   ↻ ${tr("tui.repeat")}: ${
            st().repeat === "one" ? tr("tui.repeatOne") : st().repeat === "all" ? tr("tui.repeatAll") : tr("tui.no")
          }   ${store.muted() ? tr("tui.muted") : tr("tui.volume", { n: Math.round(store.level() * 100) })}`}
        </Text>
        <Text>{" "}</Text>
        <Text class="text-muted-foreground">{tr("common.upNext")}</Text>
        <Rows
          label={tr("common.upNext")}
          items={store.upcoming()}
          selected={at()}
          active
          keyOf={(x, i) => `${x.id}:${i}`}
          onPress={(i) => at.set(i)}
        >
          {(x, i, on) => (
            <>
              <Text class={tone(on(), true, "text-muted-foreground")}>{`${String(i() + 1).padStart(2)}  `}</Text>
              <Text class={`min-w-0 flex-1 ${tone(on(), true, "text-foreground")}`} style={{ numberOfLines: 1 }}>
                {x().artist ? `${x().title} · ${x().artist}` : x().title}
              </Text>
              <Text class={tone(on(), true, "text-muted-foreground")}>{` ${clock(x().duration)}`}</Text>
            </>
          )}
        </Rows>
      </View>
    </View>
  );
}
