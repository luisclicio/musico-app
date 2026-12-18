// The sidebar: the library's sections, the playlists, and the scan's progress.
import { Text, View } from "nsh";
import { ownTitleBar } from "../window";
import { IconButton, NavItem, Progress, SectionTitle, WindowBar } from "../ui";
import { sameSection, type Section, type Store } from "../store";
import { dialog } from "./dialogs";

export function Sidebar(props: { store: Store; compact: boolean }) {
  const store = props.store;
  const is = (s: Section) => sameSection(store.section(), s);
  const brand = () => (
    <>
        <View class="size-6 items-center justify-center rounded-(--radius-sm) bg-primary">
          <Text class="text-xs font-semibold text-primary-foreground">M</Text>
        </View>
        {props.compact ? null : <Text class="text-base font-semibold text-sidebar-foreground">Musico</Text>}
    </>
  );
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
        label="Todas as faixas"
        icon="list-music"
        count={store.allCount()}
        compact={props.compact}
        selected={is({ kind: "all" })}
        onPress={() => store.open({ kind: "all" })}
      />
      <NavItem
        label="Pastas"
        icon="folder"
        compact={props.compact}
        selected={store.section().kind === "folder"}
        onPress={() => {
          const first = store.folders()[0];
          store.open(first ? { kind: "folder", path: first.path } : { kind: "settings" });
        }}
      />
      <NavItem
        label="Favoritas"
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
          label="Playlists"
          trailing={<IconButton icon="plus" label="Nova playlist" size="sm" onPress={() => dialog.set({ kind: "new-playlist", tracks: [] })} />}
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
            {store.scan().total ? `Atualizando biblioteca… ${store.scan().done} de ${store.scan().total}` : "Procurando músicas…"}
          </Text>
          <Progress label="Atualizando biblioteca" value={store.scan().total ? store.scan().done / store.scan().total : undefined} />
        </View>
      </If>
      <NavItem
        label="Configurações"
        icon="settings"
        compact={props.compact}
        selected={is({ kind: "settings" })}
        onPress={() => store.open({ kind: "settings" })}
      />
    </View>
  );
}

