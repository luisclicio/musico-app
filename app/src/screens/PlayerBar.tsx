// The player bar: what plays, the transport, the position and the volume.
// It narrows in steps (.ui-studio `compact`, `narrow`, `tiny`) and never
// hides a control without a path to it: what leaves the bar is on the
// now-playing page, which the track itself opens.
import { signal, Text, View } from "nsh";
import { Ambient, Cover, FadeOnChange, IconButton, Slider } from "../ui";
import type { Store } from "../store";
import { clock, errorText } from "./format";
import { coverBackdrop } from "../appearance";
import { t as tr } from "nsh/i18n";

/** full: from 1100 pt; medium: every control, shorter; narrow: under 820; tiny: under 520. */
export type BarSize = "full" | "medium" | "narrow" | "tiny";

export function PlayerBar(props: { store: Store; size: BarSize }) {
  const store = props.store;
  const state = store.playerState;
  const volume = store.volume;
  /** While the seek thumb is dragged, the dragged position; the engine's otherwise. */
  const dragging = signal<number | null>(null);
  const current = store.current;
  const playing = () => state().status === "playing";
  const idle = () => state().index < 0;
  const small = () => props.size === "narrow" || props.size === "tiny";

  const track = () => (
    <View
      role="button"
      accessibilityLabel={idle() ? tr("common.nothingPlaying") : tr("player.playingNow", { title: state().title })}
      disabled={idle()}
      onPress={() => store.view.set("now-playing")}
      class={`min-w-0 flex-row items-center gap-3 rounded-(--radius) ${small() ? "flex-1" : props.size === "medium" ? "w-52" : "w-64"}`}
    >
      <FadeOnChange when={state().path} class="min-w-0 flex-1 flex-row items-center gap-3">
        <Cover path={current()?.cover || undefined} size="bar" />
        <View class="min-w-0 flex-1 gap-0.5">
          <Text class="text-sm font-medium text-foreground" style={{ numberOfLines: 1 }}>
            {state().title || tr("common.nothingPlaying")}
          </Text>
          <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 1 }}>
            {errorText(state().error) || state().artist || (idle() ? tr("player.choose") : "")}
          </Text>
        </View>
      </FadeOnChange>
    </View>
  );
  // Always there, disabled with nothing playing: the bar keeps its layout.
  const heart = () => (
    <IconButton
      icon={current()?.favorite ? "heart-filled" : "heart"}
      label={current()?.favorite ? tr("player.unfavorite") : tr("common.favorite")}
      selected={current()?.favorite ?? false}
      disabled={!current()}
      onPress={() => current() && void store.toggleFavorite(current()!.id)}
    />
  );
  const previous = () => <IconButton icon="skip-back" label={tr("common.previous")} disabled={idle()} onPress={() => store.player.previous()} />;
  const play = () => (
    <IconButton
      icon={playing() ? "pause-filled" : "play-filled"}
      label={playing() ? tr("common.pause") : tr("common.play")}
      variant="primary"
      round
      size="lg"
      disabled={!store.canPlay()}
      onPress={() => store.toggle()}
    />
  );
  const next = () => <IconButton icon="skip-forward" label={tr("common.next")} disabled={idle()} onPress={() => store.player.next()} />;
  const queue = () => (
    <IconButton
      icon="list-ordered"
      label={store.queueOpen() ? tr("common.closeQueue") : tr("common.queue")}
      selected={store.queueOpen()}
      onPress={() => store.queueOpen.update((open) => !open)}
    />
  );

  const share = () => (state().duration ? Math.min(1, state().position / state().duration) : 0);
  const glow = () => (coverBackdrop() ? <Ambient path={current()?.cover || undefined} variant="glow" scrim="player" /> : null);
  const compactBar = () => (
      <View class="overflow-hidden border-t border-border bg-player">
        {glow()}
        {/* The position as a thin line; seeking is on the now-playing page. */}
        <View class="h-0.5 w-full bg-muted" testID="progress">
          <View class="h-0.5 bg-primary" style={{ width: `${share() * 100}%` }} />
        </View>
        <View class="flex-row items-center gap-2 px-3 py-2">
          {track()}
          {props.size === "tiny" ? null : heart()}
          {props.size === "tiny" ? null : previous()}
          {play()}
          {next()}
          {props.size === "tiny" ? null : queue()}
          <IconButton icon="chevron-up" label={tr("common.nowPlaying")} disabled={idle()} onPress={() => store.view.set("now-playing")} />
        </View>
      </View>
  );

  const fullBar = () => (
    <View class="flex-row items-center gap-4 overflow-hidden border-t border-border bg-player px-4 py-3">
      {glow()}
      {track()}
      {heart()}
      <View class="flex-1 items-center gap-1">
        <View class="flex-row items-center gap-2">
          <IconButton
            icon="shuffle"
            label={state().shuffle ? tr("common.shuffleOff") : tr("common.shuffle")}
            selected={state().shuffle}
            onPress={() => store.toggleShuffle()}
          />
          {previous()}
          {play()}
          {next()}
          <IconButton
            icon={state().repeat === "one" ? "repeat-1" : "repeat"}
            label={state().repeat === "off" ? tr("common.repeatAll") : state().repeat === "all" ? tr("common.repeatOne") : tr("common.repeatOff")}
            selected={state().repeat !== "off"}
            onPress={() => store.cycleRepeat()}
          />
        </View>
        <View class="w-full max-w-xl flex-row items-center gap-2">
          <Text class="w-10 text-right text-xs tabular-nums text-muted-foreground" testID="position">
            {clock(dragging() ?? state().position)}
          </Text>
          <Slider
            class="flex-1"
            label={tr("common.position")}
            value={dragging() ?? state().position}
            max={Math.max(state().duration, 1)}
            disabled={idle()}
            onChange={(v) => dragging.set(v)}
            onCommit={(v) => {
              store.player.seek(v);
              dragging.set(null);
            }}
          />
          <Text class="w-10 text-xs tabular-nums text-muted-foreground" testID="duration">
            {clock(state().duration)}
          </Text>
        </View>
      </View>
      <View class={`${props.size === "medium" ? "w-44" : "w-64"} flex-row items-center justify-end gap-2`}>
        {queue()}
        <IconButton
          icon={volume() === 0 ? "volume-x" : volume() < 0.5 ? "volume-1" : "volume-2"}
          label={volume() === 0 ? tr("common.unmute") : tr("common.mute")}
          onPress={() => store.toggleMute()}
        />
        <Slider class={props.size === "medium" ? "w-16" : "w-28"} label={tr("common.volume")} value={volume()} max={1} step={0.01} onChange={(v) => store.setVolume(v)} />
        <Text class="w-9 text-xs tabular-nums text-muted-foreground" testID="volume-level">{`${Math.round(volume() * 100)}%`}</Text>
        <IconButton icon="maximize-2" label={tr("common.nowPlaying")} disabled={idle()} onPress={() => store.view.set("now-playing")} />
      </View>
    </View>
  );

  return <>{small() ? compactBar() : fullBar()}</>;
}
