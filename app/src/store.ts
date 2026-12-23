// The app's state: what the sidebar has chosen, the library's lists, the
// player's state and the scan's progress. Rust owns the library and the
// player; this side owns what is on screen and asks again when the library
// says it changed.
import { batch, computed, effect, resource, signal, Storage, untracked } from "nsh";
import { coverAccent, showAccent } from "./appearance";
import { Library } from "musico-nshm";
import type { LibraryChange, LibraryFolder, LibraryPlaylist, LibraryTrack, Player, PlayerState, RepeatMode } from "musico-nshm";
import { t as tr } from "nsh/i18n";
import { folderError } from "./screens/format";

/** What the main area shows. */
export type Section =
  | { kind: "all" }
  | { kind: "favorites" }
  | { kind: "playlist"; id: number }
  | { kind: "folder"; path: string }
  | { kind: "settings" };

export const FAVORITES = 1;

export function sameSection(a: Section, b: Section): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "playlist" && b.kind === "playlist") return a.id === b.id;
  if (a.kind === "folder" && b.kind === "folder") return a.path === b.path;
  return true;
}

export type Store = ReturnType<typeof createStore>;

/** What the player keeps between launches. */
interface Preferences {
  /** The level in hundredths (0 to 100); earlier versions kept 0 to 1. Muting keeps it. */
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
}

const PREFERENCES = "musico.player";

/** The player's saved preferences, read before the window mounts (`loadPreferences`). */
let saved: Partial<Preferences> | undefined;

/**
 * Reads the player's preferences; awaited before `mount`, so the volume
 * slider is made at the saved level. Made at full volume and moved after,
 * the slider could report the stale full level, which then got saved.
 */
export async function loadPreferences() {
  const json = await Storage.getItem(PREFERENCES);
  saved = json ? JSON.parse(json) : {};
}

export function createStore(player: Player, library: Library) {
  const section = signal<Section>({ kind: "all" });
  const query = signal("");
  /** Bumped whenever the library says it changed: every list asks again. */
  const version = signal(0);
  const playerState = signal<PlayerState>(player.state);
  const scan = signal<LibraryChange>({ scanning: false, done: 0, total: 0 });
  /** A failure to show near what caused it, until the next action. */
  const notice = signal("");
  /** The list the player was last given: the player bar finds the current track's cover in it. */
  const queue = signal<LibraryTrack[]>([]);

  player.onState((next) => playerState.set(next));
  library.onChange((change) => {
    if (change.scanning) scan.set(change);
    else batch(() => {
      scan.set({ scanning: false, done: 0, total: 0 });
      version.update((v) => v + 1);
    });
  });
  void player.listen();
  void library.listen();

  /** The track that plays, as the library gave it (cover, favorite). */
  // A computed: the player's state ticks several times a second, and what
  // reads the track (covers, which fade in when made) must not rerun then.
  const current = computed(() => {
    const index = playerState().index;
    return index >= 0 ? queue()[index] : undefined;
  });
  /** The tracks after the current one, in play order; reread only when the queue changes. */
  const upcoming = signal<LibraryTrack[]>([]);
  let queueVersion = -1;
  effect(() => {
    const v = playerState().queueVersion;
    if (v === queueVersion) return;
    queueVersion = v;
    untracked(() => {
      const list = queue();
      upcoming.set(player.upcoming().map((i) => list[i]).filter((t) => t !== undefined));
    });
  });
  // With musicod another client (the terminal, another window) may replace
  // the queue: find its tracks in the library, by file.
  player.onQueue((paths) => {
    const mine = untracked(queue);
    if (paths.length === mine.length && paths.every((p, i) => mine[i].path === p)) return;
    void library.tracks().then((all) => {
      const byPath = new Map(all.map((t) => [t.path, t]));
      const name = (p: string) => p.slice(p.lastIndexOf("/") + 1);
      const list = paths.map(
        (p, i): LibraryTrack => byPath.get(p) ?? { id: -1 - i, path: p, title: name(p), artist: "", duration: 0, favorite: false, cover: "" },
      );
      batch(() => {
        queue.set(list);
        playingFrom.set("");
        upcoming.set(player.upcoming().map((i) => list[i]).filter((t) => t !== undefined));
      });
    });
  });

  /** The open section's name, as its page's title says it. */
  const sectionName = () => {
    const sec = section();
    switch (sec.kind) {
      case "all":
        return query().trim() ? tr("sections.searchFor", { query: query().trim() }) : tr("sections.all");
      case "favorites":
        return tr("sections.favorites");
      case "playlist":
        return playlists().find((p) => p.id === sec.id)?.name ?? tr("sections.playlist");
      case "folder":
        return sec.path.split("/").filter(Boolean).pop() ?? sec.path;
      case "settings":
        return "";
    }
  };
  /** Where the queue came from ("Todas as faixas", a playlist's name...). */
  const playingFrom = signal("");
  /** The current track's cover at up to 640 px, for the now-playing page. */
  const largeCover = resource(
    () => playerState().path || undefined,
    async (path) => (path ? await library.largeCover(path) : ""),
  );
  /** The window shows the library, or the track that plays filling it. */
  const view = signal<"library" | "now-playing">("library");
  /** The queue's panel is open beside the library. */
  const queueOpen = signal(false);

  // The accent follows the cover that plays (when the setting is on).
  let accentFor: string | undefined;
  effect(() => {
    const cover = current()?.cover || undefined;
    const on = coverAccent();
    const key = on ? cover : undefined;
    if (key === accentFor) return;
    accentFor = key;
    if (!key) return showAccent(null);
    void Library.coverAccent(key).then((a) => {
      if (accentFor === key) showAccent(a.found ? a : null);
    });
  });

  /** Lists of the library leave out repeated copies of a song (kept between launches). */
  const hideDuplicates = signal(false);
  const LIBRARY_PREFERENCES = "musico.library";
  void Storage.getItem(LIBRARY_PREFERENCES).then((saved) => {
    if (saved && JSON.parse(saved).hideDuplicates) {
      hideDuplicates.set(true);
      library.setHideDuplicates(true);
    }
  });

  /**
   * The volume's level (0 to 1) and whether it is muted, apart: muting
   * keeps the level, so unmuting goes back to it. They are the player's:
   * with musicod, the daemon's, which every client shares and the daemon
   * keeps between runs. A player in this process keeps them, with shuffle
   * and repeat, in the app's storage.
   */
  const level = computed(() => playerState().volume);
  const muted = computed(() => playerState().muted);
  /** What plays: 0 while muted, else the level. */
  const volume = computed(() => (muted() ? 0 : level()));
  const ownPlayer = !player.shared;
  const apply = (prefs: Partial<Preferences>) => {
    // The level is kept in hundredths: nsh's JSON.parse reads decimals by
    // the system's locale in a window (pt-BR's "0.4" is 0). A level of 1 or
    // less is from earlier versions, which kept it from 0 to 1.
    const v = prefs.volume;
    if (typeof v === "number" && v > 0) player.setVolume(v > 1 ? v / 100 : v);
    player.setMuted(prefs.muted === true);
    if (prefs.shuffle) player.setShuffle(true);
    if (prefs.repeat && prefs.repeat !== "off") player.setRepeat(prefs.repeat);
  };
  let loaded = !ownPlayer || saved !== undefined;
  if (ownPlayer) {
    if (saved) apply(saved);
    else
      void Storage.getItem(PREFERENCES).then((json) => {
        apply(json ? JSON.parse(json) : {});
        loaded = true;
      });
  }
  // The player's state ticks several times a second: write only what changed.
  let written = "";
  effect(() => {
    const prefs: Preferences = { volume: Math.round(level() * 100), muted: muted(), shuffle: playerState().shuffle, repeat: playerState().repeat };
    const json = JSON.stringify(prefs);
    if (ownPlayer && loaded && json !== written) {
      written = json;
      void Storage.setItem(PREFERENCES, json);
    }
  });

  const folders = resource(version, () => library.folders(), { initialValue: [] as LibraryFolder[] });
  const playlists = resource(version, () => library.playlists(), { initialValue: [] as LibraryPlaylist[] });
  const allCount = resource(version, async () => (await library.tracks()).length, { initialValue: 0 });

  /** The tracks of a section, or what `q` finds in "all". */
  const loadTracks = async (s: Section, q: string): Promise<LibraryTrack[]> => {
    switch (s.kind) {
      case "all":
        return q ? library.search(q) : library.tracks();
      case "favorites":
        return library.playlistTracks(FAVORITES);
      case "playlist":
        return library.playlistTracks(s.id);
      case "folder":
        return library.tracksIn(s.path);
      case "settings":
        return [];
    }
  };
  const listing = resource(
    () => ({ s: section(), q: query().trim(), v: version() }),
    async ({ s, q }) => ({ section: JSON.stringify(s), tracks: await loadTracks(s, q) }),
    { initialValue: { section: "", tracks: [] as LibraryTrack[] } },
  );
  /** The tracks of the current section (the search's results while there is a query in "all"). */
  const tracks = () => listing().tracks;
  /** The section `tracks` are from: just after another opens, still the last one's. */
  const tracksSection = computed(() => listing().section);

  /** The folders directly inside the open folder. */
  const subfolders = resource(
    () => {
      const s = section();
      return s.kind === "folder" ? { path: s.path, v: version() } : undefined;
    },
    ({ path }) => library.subfolders(path),
    { initialValue: [] },
  );

  async function run<T>(work: () => Promise<T>): Promise<T | undefined> {
    notice.set("");
    try {
      return await work();
    } catch (e) {
      notice.set(String(e instanceof Error ? e.message : e));
      return undefined;
    }
  }

  return {
    player,
    library,
    section,
    query,
    playerState,
    scan,
    notice,
    queue,
    current,
    upcoming,
    playingFrom,
    largeCover,
    view,
    queueOpen,
    volume,
    level,
    muted,
    hideDuplicates,
    folders,
    playlists,
    allCount,
    tracks,
    tracksSection,
    subfolders,

    open(next: Section) {
      batch(() => {
        section.set(next);
        if (next.kind !== "all") query.set("");
      });
    },

    /** Plays `list` from the track at `index`: the list becomes the queue. */
    play(list: LibraryTrack[], index: number) {
      queue.set(list);
      playingFrom.set(sectionName());
      player.playQueue(
        list.map((t) => ({ path: t.path, title: t.title, artist: t.artist, duration: t.duration, cover: t.cover })),
        index,
      );
    },

    /**
     * Play and pause; with nothing loaded yet, plays the list on screen
     * from its first track, or from any of them with shuffle on.
     */
    toggle() {
      if (playerState().index >= 0) return player.toggle();
      const list = section().kind === "settings" ? [] : tracks();
      if (list.length) this.play(list, playerState().shuffle ? Math.floor(Math.random() * list.length) : 0);
    },
    /** Whether `toggle` has something to play. */
    canPlay: () => playerState().index >= 0 || (section().kind !== "settings" && tracks().length > 0),

    /** Mutes, or unmutes back to the level there was. */
    toggleMute: () => player.setMuted(!muted()),

    setHideDuplicates(hide: boolean) {
      hideDuplicates.set(hide);
      library.setHideDuplicates(hide);
      void Storage.setItem(LIBRARY_PREFERENCES, JSON.stringify({ hideDuplicates: hide }));
    },
    /** Sets the level; 0 (the slider at its start) mutes and keeps the level there was. */
    setVolume(v: number) {
      if (v <= 0) return player.setMuted(true);
      player.setVolume(Math.min(1, v));
      if (muted()) player.setMuted(false);
    },
    toggleShuffle: () => player.setShuffle(!playerState().shuffle),
    /** Off → all → one → off. */
    cycleRepeat() {
      const next: Record<RepeatMode, RepeatMode> = { off: "all", all: "one", one: "off" };
      player.setRepeat(next[playerState().repeat]);
    },

    async toggleFavorite(id: number) {
      await run(() => library.toggleFavorite(id));
      // The queue is the list as it was given: keep its hearts current.
      queue.update((list) => list.map((t) => (t.id === id ? { ...t, favorite: !t.favorite } : t)));
    },
    removeUpcoming: (at: number) => player.removeUpcoming(at),
    moveUpcoming: (from: number, to: number) => player.moveUpcoming(from, to),
    clearUpcoming: () => player.clearUpcoming(),
    /** Plays the track at `at` in `upcoming` now, keeping the rest after it. */
    playUpcoming(at: number) {
      for (let i = 0; i < at; i++) player.removeUpcoming(0);
      player.next();
    },
    addToPlaylist: (playlist: number, ids: number[]) => run(() => library.addToPlaylist(playlist, ids)),
    removeFromPlaylist: (playlist: number, position: number) => run(() => library.removeFromPlaylist(playlist, position)),

    async createPlaylist(name: string, withTracks: number[] = []) {
      const id = await run(() => library.createPlaylist(name));
      if (id !== undefined && withTracks.length) await run(() => library.addToPlaylist(id, withTracks));
      return id;
    },
    renamePlaylist: (id: number, name: string) => run(() => library.renamePlaylist(id, name)),
    async deletePlaylist(id: number) {
      await run(() => library.deletePlaylist(id));
      const s = section();
      if (s.kind === "playlist" && s.id === id) section.set({ kind: "all" });
    },

    /** Includes `path` and scans it; resolves with what went wrong, or "" when it was included. */
    async addFolder(path: string) {
      notice.set("");
      try {
        await library.addFolder(path);
      } catch (e) {
        return folderError(String(e instanceof Error ? e.message : e));
      }
      void run(() => library.scan());
      return "";
    },
    removeFolder: (id: number) => run(() => library.removeFolder(id)),
    rescan: () => run(() => library.scan()),
  };
}
