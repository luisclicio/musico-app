// The player bar: what plays, the transport, the position and the volume.
// It narrows in steps (.ui-studio `compact`, `narrow`, `tiny`) and never
// hides a control without a path to it: what leaves the bar is on the
// now-playing page, which the track itself opens.
import { signal, Text, View } from "nsh";
import { Cover, FadeOnChange, IconButton, Slider } from "../ui";
import type { Store } from "../store";
import { clock } from "./format";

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
      accessibilityLabel={idle() ? "Nada tocando" : `Tocando agora: ${state().title}`}
      disabled={idle()}
      onPress={() => store.view.set("now-playing")}
      class={`min-w-0 flex-row items-center gap-3 rounded-(--radius) ${small() ? "flex-1" : props.size === "medium" ? "w-52" : "w-64"}`}
    >
      <FadeOnChange when={state().path} class="min-w-0 flex-1 flex-row items-center gap-3">
        <Cover path={current()?.cover || undefined} size="bar" />
        <View class="min-w-0 flex-1 gap-0.5">
          <Text class="text-sm font-medium text-foreground" style={{ numberOfLines: 1 }}>
            {state().title || "Nada tocando"}
          </Text>
          <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 1 }}>
            {state().error || state().artist || (idle() ? "Escolha uma faixa para tocar" : "")}
          </Text>
        </View>
      </FadeOnChange>
    </View>
  );
  // Always there, disabled with nothing playing: the bar keeps its layout.
  const heart = () => (
    <IconButton
      icon={current()?.favorite ? "heart-filled" : "heart"}
      label={current()?.favorite ? "Desfavoritar" : "Favoritar"}
      selected={current()?.favorite ?? false}
      disabled={!current()}
      onPress={() => current() && void store.toggleFavorite(current()!.id)}
    />
  );
  const previous = () => <IconButton icon="skip-back" label="Anterior" disabled={idle()} onPress={() => store.player.previous()} />;
  const play = () => (
    <IconButton
      icon={playing() ? "pause-filled" : "play-filled"}
      label={playing() ? "Pausar" : "Tocar"}
      variant="primary"
      round
      size="lg"
      disabled={!store.canPlay()}
      onPress={() => store.toggle()}
    />
  );
  const next = () => <IconButton icon="skip-forward" label="Próxima" disabled={idle()} onPress={() => store.player.next()} />;
  const queue = () => (
    <IconButton
      icon="list-ordered"
      label={store.queueOpen() ? "Fechar a fila" : "Fila"}
      selected={store.queueOpen()}
      onPress={() => store.queueOpen.update((open) => !open)}
    />
  );

  const share = () => (state().duration ? Math.min(1, state().position / state().duration) : 0);
  const compactBar = () => (
      <View class="border-t border-border bg-player">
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
          <IconButton icon="chevron-up" label="Tocando agora" disabled={idle()} onPress={() => store.view.set("now-playing")} />
        </View>
      </View>
  );

  const fullBar = () => (
    <View class="flex-row items-center gap-4 border-t border-border bg-player px-4 py-3">
      {track()}
      {heart()}
      <View class="flex-1 items-center gap-1">
        <View class="flex-row items-center gap-2">
          <IconButton
            icon="shuffle"
            label={state().shuffle ? "Desligar aleatório" : "Aleatório"}
            selected={state().shuffle}
            onPress={() => store.toggleShuffle()}
          />
          {previous()}
          {play()}
          {next()}
          <IconButton
            icon={state().repeat === "one" ? "repeat-1" : "repeat"}
            label={state().repeat === "off" ? "Repetir tudo" : state().repeat === "all" ? "Repetir esta faixa" : "Não repetir"}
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
            label="Posição"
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
          label={volume() === 0 ? "Ativar som" : "Silenciar"}
          onPress={() => store.toggleMute()}
        />
        <Slider class={props.size === "medium" ? "w-16" : "w-28"} label="Volume" value={volume()} max={1} step={0.01} onChange={(v) => store.setVolume(v)} />
        <IconButton icon="maximize-2" label="Tocando agora" disabled={idle()} onPress={() => store.view.set("now-playing")} />
      </View>
    </View>
  );

  return <>{small() ? compactBar() : fullBar()}</>;
}
