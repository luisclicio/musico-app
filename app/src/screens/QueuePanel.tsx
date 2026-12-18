// The queue's panel, beside the library: what plays now and what comes next.
import { List, signal, Text, View } from "nsh";
import { Button, Cover, DragChip, Icon, IconButton, ListRow, Menu, MenuItem, MenuSeparator, SectionTitle } from "../ui";
import type { Store } from "../store";
import { count, total } from "./format";
import { t as tr } from "nsh/i18n";

export function QueuePanel(props: { store: Store }) {
  const store = props.store;
  const next = store.upcoming;
  const summary = () => {
    const now = store.current();
    const all = now ? [now, ...next()] : next();
    return `${count(all.length)} · ${total(all.reduce((sum, t) => sum + t.duration, 0))}`;
  };
  return (
    <View role="region" accessibilityLabel={tr("common.queue")} class="w-80 border-s border-sidebar-border bg-sidebar">
      <View class="flex-row items-center gap-2 border-b border-sidebar-border px-4 py-3">
        <View class="min-w-0 flex-1 gap-0.5">
          <Text role="header" class="text-base font-semibold text-foreground">{tr("common.queue")}</Text>
          <Text class="text-xs text-muted-foreground">{summary()}</Text>
        </View>
        <IconButton icon="x" label={tr("common.closeQueue")} onPress={() => store.queueOpen.set(false)} />
      </View>

      <View class="min-h-0 flex-1 gap-1 p-2">
        {store.current() ? (
          <View class="gap-1">
            <SectionTitle label={tr("common.nowPlaying")} />
            <ListRow
              title={store.current()!.title}
              subtitle={store.current()!.artist}
              leading={<Cover path={store.current()!.cover || undefined} size="row" />}
              selected
              onPress={() => store.view.set("now-playing")}
            />
          </View>
        ) : null}

        <View class="flex-row items-center pe-1">
          <View class="flex-1">
            <SectionTitle label={tr("common.upNext")} />
          </View>
          {next().length ? <Button label={tr("queue.clear")} variant="ghost" size="sm" onPress={() => store.clearUpcoming()} /> : null}
        </View>
        {next().length ? null : (
          <Text class="px-3 py-2 text-sm text-muted-foreground">{tr("common.nothingNext")}</Text>
        )}
        <View class="min-h-0 flex-1">
          <UpcomingList store={store} />
        </View>
      </View>
    </View>
  );
}

/** What a dragged row of the queue carries: where it is in `upcoming`. */
type DraggedRow = { kind: "upcoming"; at: number };

function UpcomingList(props: { store: Store }) {
  const store = props.store;
  const next = store.upcoming;
  /** Where a dragged row would land: before or after the row at `at`. */
  const line = signal<{ at: number; after: boolean } | null>(null);
  const drop = (from: number, at: number, after: boolean) => {
    let to = at + (after ? 1 : 0);
    if (from < to) to -= 1;
    if (to !== from) store.moveUpcoming(from, to);
  };
  return (
    <List
      each={next()}
      keyExtractor={(t, i) => `${t.id}:${i}`}
      class="flex-1"
      estimatedItemSize={48}
      contentClass="gap-0.5"
    >
      {(track, index) => (
        <View
          dragValue={{ kind: "upcoming", at: index() } satisfies DraggedRow}
          dragPreview={<DragChip title={track().title} />}
          canDrop={(v) => (v as DraggedRow).kind === "upcoming" && (v as DraggedRow).at !== index()}
          onDragOver={({ y, height }) => line.set({ at: index(), after: y > height / 2 })}
          onDragLeave={() => line()?.at === index() && line.set(null)}
          onDrop={({ value, y, height }) => {
            line.set(null);
            drop((value as DraggedRow).at, index(), y > height / 2);
          }}
          class={`border-y-2 data-dragging:opacity-40 ${
            line()?.at === index() ? (line()!.after ? "border-t-transparent border-b-brand" : "border-t-brand border-b-transparent") : "border-transparent"
          }`}
        >
        <ListRow
          title={track().title}
          subtitle={track().artist}
          label={`${track().title}, ${track().artist}`}
          leading={
            <View class="flex-row items-center gap-2">
              <Icon name="grip-vertical" size={14} tone="faint" />
              <Cover path={track().cover || undefined} size="row" />
            </View>
          }
          onPress={() => store.playUpcoming(index())}
          trailing={
            <View class="flex-row items-center">
              <Menu trigger={<IconButton icon="ellipsis" label={tr("queue.move", { title: track().title })} size="sm" />}>
                <MenuItem label={tr("queue.playNow")} icon="play" onSelect={() => store.playUpcoming(index())} />
                <MenuSeparator />
                <MenuItem label={tr("queue.toTop")} icon="list-start" disabled={index() === 0} onSelect={() => store.moveUpcoming(index(), 0)} />
                <MenuItem label={tr("queue.up")} icon="chevron-up" disabled={index() === 0} onSelect={() => store.moveUpcoming(index(), index() - 1)} />
                <MenuItem label={tr("queue.down")} icon="chevron-down" disabled={index() === next().length - 1} onSelect={() => store.moveUpcoming(index(), index() + 1)} />
              </Menu>
              <IconButton icon="x" label={tr("queue.remove", { title: track().title })} size="sm" onPress={() => store.removeUpcoming(index())} />
            </View>
          }
        />
        </View>
      )}
    </List>
  );
}
