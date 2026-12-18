// The library window: sidebar, the current section and the player bar.
import { computed, keymap, platform, Text, View, windowSize } from "nsh";
import type { Library, Player } from "musico-nshm";
import { Button, Empty, FadeOnChange, IconButton, ListRow, IconSlot, Menu, MenuItem, MenuSeparator, Reveal, SearchField, WindowBar, WindowControls } from "../ui";
import { ownTitleBar } from "../window";
import { createStore, type Store } from "../store";
import { Dialogs, dialog } from "./dialogs";
import { PlayerBar, type BarSize } from "./PlayerBar";
import { Settings } from "./Settings";
import { TuiScreen } from "../tui/TuiScreen";
import { Sidebar } from "./Sidebar";
import { TrackList } from "./TrackList";
import { NowPlaying } from "./NowPlaying";
import { QueuePanel } from "./QueuePanel";
import { Background } from "./Background";
import { clock, count, total } from "./format";
import { t as tr } from "nsh/i18n";

/** Below this width the sidebar keeps only its icons and the player bar is shorter. */
const MEDIUM = 1100;
/** Below this width the player bar keeps its essentials and the queue opens over the list. */
const NARROW = 820;
/** Below this width the bar keeps the track, play, next and the now-playing page. */
const TINY = 520;



function parent(path: string): string {
  return path.slice(0, path.lastIndexOf("/")) || "/";
}

function basename(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1) || path;
}

/** The header of a section: its title, a summary, and its actions. */
function Header(props: { store: Store }) {
  const store = props.store;
  const s = () => store.section();
  const list = () => store.tracks();
  const playlist = () => {
    const sec = s();
    return sec.kind === "playlist" ? store.playlists().find((p) => p.id === sec.id) : undefined;
  };
  const folderRoot = () => {
    const sec = s();
    return sec.kind === "folder" ? store.folders().find((f) => f.path === sec.path) : undefined;
  };
  const title = () => {
    const sec = s();
    switch (sec.kind) {
      case "all":
        return store.query().trim() ? tr("sections.search") : tr("sections.all");
      case "favorites":
        return tr("sections.favorites");
      case "playlist":
        return playlist()?.name ?? tr("sections.playlist");
      case "folder":
        return basename(sec.path);
      case "settings":
        return tr("sections.settings");
    }
  };
  const summary = () => {
    if (s().kind === "settings") return "";
    const tracks = list();
    if (!tracks.length) return "";
    return `${count(tracks.length)} · ${total(tracks.reduce((sum, t) => sum + t.duration, 0))}`;
  };

  return (
    <View class={`gap-4 px-6 pb-4 ${ownTitleBar() ? "pt-1" : "pt-6"}`}>
      <View class="flex-row items-center gap-3">
        {s().kind === "folder" && !folderRoot() ? (
          <IconButton
            icon="chevron-left"
            label={tr("library.parentFolder")}
            onPress={() => {
              const sec = s();
              if (sec.kind === "folder") store.open({ kind: "folder", path: parent(sec.path) });
            }}
          />
        ) : null}
        <View class="min-w-0 flex-1 gap-1">
          <Text role="header" class="text-xl font-semibold text-foreground" style={{ numberOfLines: 1 }}>
            {title()}
          </Text>
          {summary() ? <Text class="text-sm text-muted-foreground">{summary()}</Text> : null}
        </View>
        {playlist() ? (
          <Menu trigger={<IconButton icon="ellipsis" label={tr("library.playlistActions")} variant="secondary" />}>
            <MenuItem
              label={tr("common.rename")}
              icon="pencil"
              onSelect={() => dialog.set({ kind: "rename-playlist", id: playlist()!.id, name: playlist()!.name })}
            />
            <MenuSeparator />
            <MenuItem
              label={tr("common.deletePlaylist")}
              icon="trash-2"
              destructive
              onSelect={() => dialog.set({ kind: "delete-playlist", id: playlist()!.id, name: playlist()!.name })}
            />
          </Menu>
        ) : null}
      </View>
      {s().kind === "all" && store.folders().length ? (
        <SearchField
          value={store.query()}
          placeholder={tr("library.searchPlaceholder")}
          onChange={(v) => store.query.set(v)}
          class="max-w-md"
        />
      ) : null}
      {store.notice() ? <Text class="text-sm text-destructive">{store.notice()}</Text> : null}
    </View>
  );
}

/** What a section shows when it has no tracks. */
function Nothing(props: { store: Store }) {
  const store = props.store;
  const s = () => store.section();
  return (
    <>
      {!store.folders().length ? (
        <Empty
          icon="folder-plus"
          title={tr("library.emptyTitle")}
          description={tr("library.emptyBody")}
          action={<Button label={tr("common.addFolder")} icon="folder-plus" variant="primary" onPress={() => dialog.set({ kind: "add-folder" })} />}
        />
      ) : s().kind === "all" && store.query().trim() ? (
        <Empty icon="search" title={tr("library.notFound")} description={tr("library.notFoundBody")} />
      ) : s().kind === "favorites" ? (
        <Empty icon="heart" title={tr("library.noFavorites")} description={tr("library.noFavoritesBody")} />
      ) : s().kind === "playlist" ? (
        <Empty icon="list-plus" title={tr("library.emptyPlaylist")} description={tr("library.emptyPlaylistBody")} />
      ) : store.scan().scanning ? (
        <Empty icon="loader-circle" title={tr("common.searching")} />
      ) : (
        <Empty icon="music" title={tr("library.noTracks")} />
      )}
    </>
  );
}

/** The open folder's subfolders, above its tracks. */
function Subfolders(props: { store: Store }) {
  const store = props.store;
  return (
    <View class="gap-0.5 px-3 pb-2">
      <Each of={store.subfolders()} key={(f) => f.path}>
        {(f) => (
          <ListRow
            title={f().name}
            subtitle={count(f().tracks)}
            leading={<IconSlot name="folder" />}
            trailing={<IconSlot name="chevron-right" />}
            onPress={() => store.open({ kind: "folder", path: f().path })}
          />
        )}
      </Each>
    </View>
  );
}

function Content(props: { store: Store }) {
  const store = props.store;
  const s = () => store.section();
  const playlistId = () => {
    const sec = s();
    return sec.kind === "playlist" ? sec.id : sec.kind === "favorites" ? 1 : undefined;
  };
  // Only whether there are tracks: a refetched list (a favorite) keeps its
  // TrackList, and so its scroll, instead of making a new one.
  const hasTracks = computed(() => store.tracks().length > 0);
  return (
    <FadeOnChange when={JSON.stringify(s())} class="min-h-0 flex-1">
      {s().kind === "settings" ? (
        <Settings store={store} />
      ) : (
        <>
          {s().kind === "folder" ? <Subfolders store={store} /> : null}
          {hasTracks() ? (
            <TrackList store={store} tracks={store.tracks()} playlist={playlistId()} />
          ) : s().kind === "folder" && store.subfolders().length ? null : (
            <Nothing store={store} />
          )}
        </>
      )}
    </FadeOnChange>
  );
}

/** The library window, for `player` and `library`. */
export function LibraryScreen(props: { player: Player; library: Library; /** The tray, notifications and a second launch (the real app, not the demo). */ background?: boolean }) {
  const store = createStore(props.player, props.library);
  // A terminal gets its own layout over the same store (src/tui).
  if (platform.idiom === "terminal") return <TuiScreen store={store} />;
  const narrow = () => windowSize().width < NARROW;
  const size = (): BarSize => {
    const w = windowSize().width;
    return w < TINY ? "tiny" : w < NARROW ? "narrow" : w < MEDIUM ? "medium" : "full";
  };

  keymap.bind("space", () => store.toggle(), { when: "notEditing", overFocused: "pointer" });
  keymap.bind("mod+f", () => store.open({ kind: "all" }));
  keymap.bind("mod+n", () => dialog.set({ kind: "new-playlist", tracks: [] }));

  return (
    <View class="flex-1 bg-background">
      {/* Under the now-playing page the library stays mounted (its scroll kept), hidden from screen readers. */}
      <View class="min-h-0 flex-1 flex-row" accessibilityElementsHidden={store.view() === "now-playing"}>
        <Sidebar store={store} compact={windowSize().width < MEDIUM} />
        <View class="min-w-0 flex-1">
          {ownTitleBar() ? (
            <WindowBar class="justify-end">
              <WindowControls />
            </WindowBar>
          ) : null}
          <Header store={store} />
          <Content store={store} />
        </View>
        <Reveal show={store.queueOpen() && !narrow() && store.view() === "library"} from="end">
          <QueuePanel store={store} />
        </Reveal>
      </View>
      <PlayerBar store={store} size={size()} />
      <Reveal show={store.view() === "now-playing"} from="below" class="absolute inset-0 flex-row bg-stage">
        <NowPlaying store={store} />
        <Reveal show={store.queueOpen() && !narrow()} from="end">
          <QueuePanel store={store} />
        </Reveal>
      </Reveal>
      {/* Under 820 pt the queue opens over everything, closed by its scrim, its x or Escape. */}
      {narrow() && store.queueOpen() ? <QueueScrim onClose={() => store.queueOpen.set(false)} /> : null}
      <Reveal show={narrow() && store.queueOpen()} from="end" class="absolute inset-y-0 right-0 max-w-full bg-background shadow-xl">
        <QueuePanel store={store} />
      </Reveal>
      <Dialogs store={store} />
      {props.background ? <Background store={store} /> : null}
    </View>
  );
}

/** Behind the overlaid queue: a press or Escape closes it (the key goes with the scrim). */
function QueueScrim(props: { onClose: () => void }) {
  keymap.bind("escape", props.onClose);
  return <View class="absolute inset-0 bg-(--scrim)" onPress={props.onClose} accessibilityLabel={tr("common.closeQueue")} />;
}

export { clock };
