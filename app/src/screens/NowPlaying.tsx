// The now-playing page: the track that plays filling the window, its cover
// big, the transport, and what comes next.
import { keymap, List, signal, Text, View, windowSize } from "nsh";
import { Ambient, Cover, FadeOnChange, IconButton, ListRow, SectionTitle, Slider, WindowBar, WindowControls } from "../ui";
import type { Store } from "../store";
import { ownTitleBar } from "../window";
import { coverBackdrop } from "../appearance";
import { clock, errorText } from "./format";
import { t as tr } from "nsh/i18n";

/** Below this width the page drops the list of what comes next. */
const SPLIT = 900;

export function NowPlaying(props: { store: Store }) {
  const store = props.store;
  const state = store.playerState;
  const track = store.current;
  const dragging = signal<number | null>(null);
  const playing = () => state().status === "playing";
  const wide = () => windowSize().width >= SPLIT;
  /** The cover fills what the page leaves it, between 200 and 520 points. */
  const side = () => Math.round(Math.max(200, Math.min(520, windowSize().height - 330, wide() ? windowSize().width * 0.4 : windowSize().width - 64)));
  const back = () => store.view.set("library");
  keymap.bind("escape", back, { when: "notEditing" });

  const top = (
    <>
      <IconButton icon="chevron-down" label={tr("player.back")} onPress={back} />
      <Text class="flex-1 text-center text-xs text-muted-foreground" style={{ numberOfLines: 1 }}>
        {store.playingFrom() ? tr("player.playingFrom", { name: store.playingFrom() }) : ""}
      </Text>
      <IconButton
        icon="list-ordered"
        label={store.queueOpen() ? tr("common.closeQueue") : tr("common.queue")}
        selected={store.queueOpen()}
        onPress={() => store.queueOpen.update((open) => !open)}
      />
    </>
  );

  return (
    <View class="flex-1 overflow-hidden bg-stage" testID="now-playing">
      {coverBackdrop() ? <Ambient path={track()?.cover || undefined} variant="page" scrim="stage" /> : null}
      {ownTitleBar() ? (
        <WindowBar class="gap-2 ps-3">
          {top}
          <WindowControls />
        </WindowBar>
      ) : (
        <View class="flex-row items-center gap-2 px-3 py-2">{top}</View>
      )}

      <View class="min-h-0 flex-1 flex-row items-start justify-center gap-16 px-12 pb-6 pt-2">
        <View class="gap-6" style={{ width: side() }}>
          <FadeOnChange when={state().path}>
            <Cover path={store.largeCover() || track()?.cover || undefined} size={side()} />
          </FadeOnChange>

          <View class="flex-row items-center gap-3">
            <View class="min-w-0 flex-1 gap-1">
              <Text role="header" class="text-2xl font-semibold text-foreground" style={{ numberOfLines: 1 }}>
                {state().title || tr("common.nothingPlaying")}
              </Text>
              <Text class="text-sm text-muted-foreground" style={{ numberOfLines: 1 }}>
                {errorText(state().error) || state().artist}
              </Text>
            </View>
            <IconButton
              icon={track()?.favorite ? "heart-filled" : "heart"}
              label={track()?.favorite ? tr("player.unfavorite") : tr("common.favorite")}
              selected={track()?.favorite ?? false}
              disabled={!track()}
              onPress={() => track() && void store.toggleFavorite(track()!.id)}
            />
          </View>

          <View class="gap-1">
            <Slider
              label={tr("common.position")}
              value={dragging() ?? state().position}
              max={Math.max(state().duration, 1)}
              onChange={(v) => dragging.set(v)}
              onCommit={(v) => {
                store.player.seek(v);
                dragging.set(null);
              }}
            />
            <View class="flex-row justify-between">
              <Text class="text-xs tabular-nums text-muted-foreground">{clock(dragging() ?? state().position)}</Text>
              <Text class="text-xs tabular-nums text-muted-foreground">
                -{clock(state().duration - (dragging() ?? state().position))}
              </Text>
            </View>
          </View>

          <View class="flex-row items-center justify-between">
            <IconButton
              icon="shuffle"
              label={state().shuffle ? tr("common.shuffleOff") : tr("common.shuffle")}
              selected={state().shuffle}
              onPress={() => store.toggleShuffle()}
            />
            <IconButton icon="skip-back" label={tr("common.previous")} onPress={() => store.player.previous()} />
            <IconButton
              icon={playing() ? "pause-filled" : "play-filled"}
              label={playing() ? tr("common.pause") : tr("common.play")}
              variant="primary"
              round
              size="lg"
              onPress={() => store.player.toggle()}
            />
            <IconButton icon="skip-forward" label={tr("common.next")} onPress={() => store.player.next()} />
            <IconButton
              icon={state().repeat === "one" ? "repeat-1" : "repeat"}
              label={state().repeat === "off" ? tr("common.repeatAll") : state().repeat === "all" ? tr("common.repeatOne") : tr("common.repeatOff")}
              selected={state().repeat !== "off"}
              onPress={() => store.cycleRepeat()}
            />
          </View>
        </View>

        {wide() && !store.queueOpen() ? (
          <View class="max-w-xl min-w-0 flex-1 gap-1 self-stretch pt-16">
            <SectionTitle label={tr("common.upNext")} />
            {store.upcoming().length ? null : (
              <Text class="px-3 py-2 text-sm text-muted-foreground">{tr("common.nothingNext")}</Text>
            )}
            <List
              each={store.upcoming()}
              keyExtractor={(t, i) => `${t.id}:${i}`}
              estimatedItemSize={48}
              class="min-h-0 flex-1"
              contentClass="pb-6"
              fadingEdgeLength={{ start: 12, end: 24 }}
            >
              {(t, i) => (
                <ListRow
                  title={t().title}
                  subtitle={t().artist || undefined}
                  label={`${t().title}, ${t().artist}`}
                  leading={<Cover path={t().cover || undefined} size="row" />}
                  trailing={<Text class="text-xs tabular-nums text-muted-foreground">{clock(t().duration)}</Text>}
                  onPress={() => store.playUpcoming(i())}
                />
              )}
            </List>
          </View>
        ) : null}
      </View>

      <View class="flex-row items-center justify-end gap-2 px-6 pb-4">
        <IconButton
          icon={store.volume() === 0 ? "volume-x" : store.volume() < 0.5 ? "volume-1" : "volume-2"}
          label={store.volume() === 0 ? tr("common.unmute") : tr("common.mute")}
          onPress={() => store.toggleMute()}
        />
        <Slider class="w-36" label={tr("common.volume")} value={store.volume()} max={1} step={0.01} onChange={(v) => store.setVolume(v)} />
        <Text class="w-9 text-xs tabular-nums text-muted-foreground" testID="volume-level">{`${Math.round(store.volume() * 100)}%`}</Text>
      </View>
    </View>
  );
}
