// The tracks of a section: a virtualized list of rows, each with its
// cover, title, artist, length, a favorite toggle and a menu.
import { effect, List, reduceMotion, Text, untracked, View, type ListRef } from "nsh";
import type { LibraryTrack } from "musico-nshm";
import { Cover, IconButton, ListRow, Menu, MenuItem, MenuSeparator, Submenu } from "../ui";
import { FAVORITES, type Store } from "../store";
import { dialog } from "./dialogs";

/** `m:ss`. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * `tracks` as rows; pressing one plays the list from it. `playlist` is the
 * playlist shown, whose rows can leave it.
 */
export function TrackList(props: { store: Store; tracks: LibraryTrack[]; playlist?: number }) {
  const store = props.store;
  let list: ListRef | undefined;
  /** The rows on screen, so a track change scrolls only when its row is not. */
  let visible = new Set<number>();
  // When the playing track changes (not on each tick of its position),
  // bring its row into view, centered.
  let shown = untracked(() => store.playerState().path);
  effect(() => {
    const path = store.playerState().path;
    if (path === shown) return;
    shown = path;
    untracked(() => {
      const index = props.tracks.findIndex((t) => t.path === path);
      if (index >= 0 && !visible.has(index)) {
        list?.scrollToIndex({ index, animated: !reduceMotion(), viewPosition: 0.5 });
      }
    });
  });
  return (
    <List
      ref={list}
      onViewableItemsChange={(info) => {
        visible = new Set(info.viewableItems.map((v) => v.index));
      }}
      each={props.tracks}
      keyExtractor={(t, i) => `${t.id}:${i}`}
      estimatedItemSize={48}
      class="flex-1"
      contentClass="px-3 pb-3"
      fadingEdgeLength={{ start: 12 }}
    >
      {(track, index) => (
        <ListRow
          title={track().title}
          subtitle={track().artist || undefined}
          label={`${track().title}${track().artist ? `, ${track().artist}` : ""}`}
          selected={store.playerState().path === track().path}
          onPress={() => store.play(props.tracks, index())}
          leading={<Cover path={track().cover || undefined} size="row" />}
          trailing={
            <View class="flex-row items-center gap-1">
              <Text class="w-12 text-right text-xs tabular-nums text-muted-foreground">{clock(track().duration)}</Text>
              <IconButton
                icon={track().favorite ? "heart-filled" : "heart"}
                label={track().favorite ? "Remover das favoritas" : "Favoritar"}
                size="sm"
                selected={track().favorite}
                onPress={() => void store.toggleFavorite(track().id)}
              />
              <Menu trigger={<IconButton icon="ellipsis" label={`Ações de ${track().title}`} size="sm" />}>
                <MenuItem label="Tocar" icon="play" onSelect={() => store.play(props.tracks, index())} />
                <MenuItem
                  label={track().favorite ? "Remover das favoritas" : "Favoritar"}
                  icon="heart"
                  onSelect={() => void store.toggleFavorite(track().id)}
                />
                <Submenu label="Adicionar à playlist" icon="list-plus">
                  <MenuItem
                    label="Nova playlist…"
                    icon="plus"
                    onSelect={() => dialog.set({ kind: "new-playlist", tracks: [track().id] })}
                  />
                  <Each of={store.playlists().filter((p) => !p.favorites)} key={(p) => p.id}>
                    {(p) => <MenuItem label={p().name} onSelect={() => void store.addToPlaylist(p().id, [track().id])} />}
                  </Each>
                </Submenu>
                {props.playlist !== undefined && props.playlist !== FAVORITES ? (
                  <>
                    <MenuSeparator />
                    <MenuItem
                      label="Remover da playlist"
                      icon="trash-2"
                      destructive
                      onSelect={() => void store.removeFromPlaylist(props.playlist!, index())}
                    />
                  </>
                ) : null}
              </Menu>
            </View>
          }
        />
      )}
    </List>
  );
}
