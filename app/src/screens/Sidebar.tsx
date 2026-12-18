// The sidebar: the library's sections, the playlists, and the scan's progress.
import { Text, View } from "nsh";
import { ownTitleBar } from "../window";
import { Brand, IconButton, NavItem, Progress, SectionTitle, WindowBar } from "../ui";
import { sameSection, type Section, type Store } from "../store";
import { dialog } from "./dialogs";
import { t as tr } from "nsh/i18n";

export function Sidebar(props: { store: Store; compact: boolean }) {
  const store = props.store;
  const is = (s: Section) => sameSection(store.section(), s);
  const brand = () => <Brand name={!props.compact} />;

  const favorites = () => store.playlists().find((p) => p.favorites);
  return (
    <View
      role="tablist"
      class={`gap-0.5 border-e border-sidebar-border bg-sidebar p-2 ${props.compact ? "w-14" : "w-60"}`}
    >
      {ownTitleBar() ? (
        <WindowBar class={`gap-2 pb-1 ${props.compact ? "justify-center" : "px-3"}`}>{brand()}</WindowBar>
      ) : (
        <View class={`flex-row items-center gap-2 pb-3 pt-2 ${props.compact ? "justify-center" : "px-3"}`}>{brand()}</View>
      )}

      <NavItem
        label={tr("sections.all")}
        icon="list-music"
        count={store.allCount()}
        compact={props.compact}
        selected={is({ kind: "all" })}
        onPress={() => store.open({ kind: "all" })}
      />
      <NavItem
        label={tr("sections.folders")}
        icon="folder"
        compact={props.compact}
        selected={store.section().kind === "folder"}
        onPress={() => {
          const first = store.folders()[0];
          store.open(first ? { kind: "folder", path: first.path } : { kind: "settings" });
        }}
      />
      <NavItem
        label={tr("sections.favorites")}
        icon="heart"
        count={favorites()?.tracks}
        compact={props.compact}
        selected={is({ kind: "favorites" })}
        onPress={() => store.open({ kind: "favorites" })}
      />

      {props.compact ? (
        <View class="h-4" />
      ) : (
        <SectionTitle
          label={tr("sections.playlists")}
          trailing={<IconButton icon="plus" label={tr("common.newPlaylist")} size="sm" onPress={() => dialog.set({ kind: "new-playlist", tracks: [] })} />}
        />
      )}
      <Each of={store.playlists().filter((p) => !p.favorites)} key={(p) => p.id}>
        {(p) => (
          <NavItem
            label={p().name}
            icon="list-ordered"
            count={p().tracks}
            compact={props.compact}
            selected={is({ kind: "playlist", id: p().id })}
            onPress={() => store.open({ kind: "playlist", id: p().id })}
          />
        )}
      </Each>

      <View class="flex-1" />
      <If when={store.scan().scanning}>
        <View class={`gap-2 px-3 pb-2 ${props.compact ? "hidden" : ""}`}>
          <Text class="text-xs text-muted-foreground">
            {store.scan().total ? tr("sidebar.scanning", { done: store.scan().done, total: store.scan().total }) : tr("common.searching")}
          </Text>
          <Progress label={tr("sidebar.updating")} value={store.scan().total ? store.scan().done / store.scan().total : undefined} />
        </View>
      </If>
      <NavItem
        label={tr("sections.settings")}
        icon="settings"
        compact={props.compact}
        selected={is({ kind: "settings" })}
        onPress={() => store.open({ kind: "settings" })}
      />
    </View>
  );
}

