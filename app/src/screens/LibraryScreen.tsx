// The library window: sidebar, the current section and the player bar.
import { keymap, platform, Text, View, windowSize } from "nsh";
import type { Library, Player } from "musico-nshm";
import { Button, Empty, FadeOnChange, IconButton, ListRow, IconSlot, Menu, MenuItem, MenuSeparator, Reveal, SearchField, WindowBar, WindowControls } from "../ui";
import { ownTitleBar } from "../window";
import { createStore, type Store } from "../store";
import { Dialogs, dialog } from "./dialogs";
import { PlayerBar } from "./PlayerBar";
import { Settings } from "./Settings";
import { TuiScreen } from "../tui/TuiScreen";
import { Sidebar } from "./Sidebar";
import { TrackList } from "./TrackList";
import { NowPlaying } from "./NowPlaying";
import { QueuePanel } from "./QueuePanel";
import { clock, count, total } from "./format";

/** Below this width the sidebar keeps only its icons and the player bar its essentials. */
const NARROW = 820;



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
        return store.query().trim() ? "Busca" : "Todas as faixas";
      case "favorites":
        return "Favoritas";
      case "playlist":
        return playlist()?.name ?? "Playlist";
      case "folder":
        return basename(sec.path);
      case "settings":
        return "Configurações";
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
            label="Pasta de cima"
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
          <Menu trigger={<IconButton icon="ellipsis" label="Ações da playlist" variant="secondary" />}>
            <MenuItem
              label="Renomear…"
              icon="pencil"
              onSelect={() => dialog.set({ kind: "rename-playlist", id: playlist()!.id, name: playlist()!.name })}
            />
            <MenuSeparator />
            <MenuItem
              label="Excluir playlist…"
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
          placeholder="Buscar por título, artista ou arquivo"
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
          title="Sua biblioteca está vazia"
          description="Adicione uma pasta com músicas. Ela e as subpastas são varridas e acompanhadas."
          action={<Button label="Adicionar pasta" icon="folder-plus" variant="primary" onPress={() => dialog.set({ kind: "add-folder" })} />}
        />
      ) : s().kind === "all" && store.query().trim() ? (
        <Empty icon="search" title="Nada encontrado" description="Tente outro título, artista ou nome de arquivo." />
      ) : s().kind === "favorites" ? (
        <Empty icon="heart" title="Nenhuma favorita ainda" description="Toque no coração de uma faixa para trazê-la para cá." />
      ) : s().kind === "playlist" ? (
        <Empty icon="list-plus" title="Playlist vazia" description="Adicione faixas pelo menu de ações de cada uma, em “Adicionar à playlist”." />
      ) : store.scan().scanning ? (
        <Empty icon="loader-circle" title="Procurando músicas…" />
      ) : (
        <Empty icon="music" title="Nenhuma faixa aqui" />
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
  return (
    <FadeOnChange when={JSON.stringify(s())} class="min-h-0 flex-1">
      {s().kind === "settings" ? (
        <Settings store={store} />
      ) : (
        <>
          {s().kind === "folder" ? <Subfolders store={store} /> : null}
          {store.tracks().length ? (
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
export function LibraryScreen(props: { player: Player; library: Library }) {
  const store = createStore(props.player, props.library);
  // A terminal gets its own layout over the same store (src/tui).
  if (platform.idiom === "terminal") return <TuiScreen store={store} />;
  const narrow = () => windowSize().width < NARROW;

  keymap.bind("space", () => store.toggle(), { when: "notEditing", overFocused: "pointer" });
  keymap.bind("mod+f", () => store.open({ kind: "all" }));
  keymap.bind("mod+n", () => dialog.set({ kind: "new-playlist", tracks: [] }));

  return (
    <View class="flex-1 bg-background">
      {/* Under the now-playing page the library stays mounted (its scroll kept), hidden from screen readers. */}
      <View class="min-h-0 flex-1 flex-row" accessibilityElementsHidden={store.view() === "now-playing"}>
        <Sidebar store={store} compact={narrow()} />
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
      <PlayerBar store={store} compact={narrow()} />
      <Reveal show={store.view() === "now-playing"} from="below" class="absolute inset-0 flex-row bg-stage">
        <NowPlaying store={store} />
        <Reveal show={store.queueOpen() && !narrow()} from="end">
          <QueuePanel store={store} />
        </Reveal>
      </Reveal>
      <Dialogs store={store} />
    </View>
  );
}

export { clock };
