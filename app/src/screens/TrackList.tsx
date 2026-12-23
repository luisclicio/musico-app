// The tracks of a section: a virtualized list of rows, each with its
// cover, title, artist, length, a favorite toggle and a menu.
import { computed, effect, List, reduceMotion, Text, untracked, View, windowSize, type ListRef } from "nsh";
import type { LibraryTrack } from "musico-nshm";
import { Cover, IconButton, PlayingBars, ListRow, Menu, MenuItem, MenuSeparator, Submenu } from "../ui";
import { FAVORITES, type Store } from "../store";
import { dialog } from "./dialogs";

/** `m:ss`. */
import { clock } from "./format";
import { t as tr } from "nsh/i18n";

/**
 * `tracks` as rows; pressing one plays the list from it. `playlist` is the
 * playlist shown, whose rows can leave it.
 */
export function TrackList(props: { store: Store; tracks: LibraryTrack[]; playlist?: number }) {
  const store = props.store;
  const tiny = () => windowSize().width < 520;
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
  // A section just opened starts at the playing track, centered, or at the
  // top without it. A reload of the same section keeps its scroll.
  effect(() => {
    store.tracksSection();
    untracked(() => {
      const path = store.playerState().path;
      const index = path ? props.tracks.findIndex((t) => t.path === path) : -1;
      if (index >= 0) list?.scrollToIndex({ index, animated: false, viewPosition: 0.5 });
      else list?.scrollToOffset({ offset: 0, animated: false });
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
      {(track, index) => {
        // Only these change when a track starts or pauses, not on each tick.
        const here = computed(() => store.playerState().path === track().path && store.playerState().status !== "stopped");
        const active = computed(() => here() && store.playerState().status === "playing");
        return (
        <ListRow
          title={track().title}
          subtitle={track().artist || undefined}
          label={`${track().title}${track().artist ? `, ${track().artist}` : ""}`}
          selected={store.playerState().path === track().path}
          onPress={() => store.play(props.tracks, index())}
          leading={
            <View class="flex-row items-center gap-3">
              <View class="w-6 items-end">
                {here() ? (
                  <PlayingBars active={active()} />
                ) : (
                  <Text class="text-xs tabular-nums text-muted-foreground">{index() + 1}</Text>
                )}
              </View>
              <Cover path={track().cover || undefined} size="row" />
            </View>
          }
          trailing={
            <View class="flex-row items-center gap-1">
              {/* Under 520 pt the title keeps the room: favorite is in ⋯, the length in the details. */}
              {tiny() ? null : (
                <>
                  <Text class="w-12 text-right text-xs tabular-nums text-muted-foreground">{clock(track().duration)}</Text>
                  <IconButton
                    icon={track().favorite ? "heart-filled" : "heart"}
                    label={track().favorite ? tr("common.unfavorite") : tr("common.favorite")}
                    size="sm"
                    selected={track().favorite}
                    onPress={() => void store.toggleFavorite(track().id)}
                  />
                </>
              )}
              <Menu trigger={<IconButton icon="ellipsis" label={tr("tracks.actionsOf", { title: track().title })} size="sm" />}>
                <MenuItem label={tr("common.play")} icon="play" onSelect={() => store.play(props.tracks, index())} />
                <MenuItem
                  label={track().favorite ? tr("common.unfavorite") : tr("common.favorite")}
                  icon="heart"
                  onSelect={() => void store.toggleFavorite(track().id)}
                />
                <Submenu label={tr("tracks.addToPlaylist")} icon="list-plus">
                  <MenuItem
                    label={tr("tracks.newPlaylist")}
                    icon="plus"
                    onSelect={() => dialog.set({ kind: "new-playlist", tracks: [track().id] })}
                  />
                  <Each of={store.playlists().filter((p) => !p.favorites)} key={(p) => p.id}>
                    {(p) => <MenuItem label={p().name} onSelect={() => void store.addToPlaylist(p().id, [track().id])} />}
                  </Each>
                </Submenu>
                <MenuItem label={tr("tracks.details")} icon="info" onSelect={() => dialog.set({ kind: "track-details", track: track() })} />
                {props.playlist !== undefined && props.playlist !== FAVORITES ? (
                  <>
                    <MenuSeparator />
                    <MenuItem
                      label={tr("tracks.removeFromPlaylist")}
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
        );
      }}
    </List>
  );
}
