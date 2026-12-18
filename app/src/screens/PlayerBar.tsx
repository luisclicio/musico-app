// The player bar: what plays, the transport, the position and the volume.
import { signal, Text, View } from "nsh";
import { Cover, FadeOnChange, IconButton, Slider } from "../ui";
import type { Store } from "../store";
import { clock } from "./format";

export function PlayerBar(props: { store: Store; compact: boolean }) {
  const store = props.store;
  const state = store.playerState;
  const volume = store.volume;
  /** While the seek thumb is dragged, the dragged position; the engine's otherwise. */
  const dragging = signal<number | null>(null);
  const current = store.current;
  const playing = () => state().status === "playing";
  const idle = () => state().index < 0;

  return (
    <View class="flex-row items-center gap-4 border-t border-border bg-player px-4 py-3">
      <FadeOnChange when={state().path} class={`min-w-0 flex-row items-center gap-3 ${props.compact ? "flex-1" : "w-64"}`}>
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
      {props.compact ? null : (
        // Always there, disabled with nothing playing: the bar keeps its layout.
        <IconButton
          icon={current()?.favorite ? "heart-filled" : "heart"}
          label={current()?.favorite ? "Desfavoritar" : "Favoritar"}
          selected={current()?.favorite ?? false}
          disabled={!current()}
          onPress={() => current() && void store.toggleFavorite(current()!.id)}
        />
      )}

      <View class="flex-1 items-center gap-1">
        <View class="flex-row items-center gap-2">
          {props.compact ? null : (
            <IconButton
              icon="shuffle"
              label={state().shuffle ? "Desligar aleatório" : "Aleatório"}
              selected={state().shuffle}
              onPress={() => store.toggleShuffle()}
            />
          )}
          <IconButton icon="skip-back" label="Anterior" disabled={idle()} onPress={() => store.player.previous()} />
          <IconButton
            icon={playing() ? "pause-filled" : "play-filled"}
            label={playing() ? "Pausar" : "Tocar"}
            variant="primary"
            round
            size="lg"
            disabled={!store.canPlay()}
            onPress={() => store.toggle()}
          />
          <IconButton icon="skip-forward" label="Próxima" disabled={idle()} onPress={() => store.player.next()} />
          {props.compact ? null : (
            <IconButton
              icon={state().repeat === "one" ? "repeat-1" : "repeat"}
              label={state().repeat === "off" ? "Repetir tudo" : state().repeat === "all" ? "Repetir esta faixa" : "Não repetir"}
              selected={state().repeat !== "off"}
              onPress={() => store.cycleRepeat()}
            />
          )}
        </View>
        {props.compact ? null : (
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
        )}
      </View>

      {props.compact ? null : (
        <View class="w-64 flex-row items-center justify-end gap-2">
          <IconButton
            icon="list-ordered"
            label={store.queueOpen() ? "Fechar a fila" : "Fila"}
            selected={store.queueOpen()}
            onPress={() => store.queueOpen.update((open) => !open)}
          />
          <IconButton
            icon={volume() === 0 ? "volume-x" : volume() < 0.5 ? "volume-1" : "volume-2"}
            label={volume() === 0 ? "Ativar som" : "Silenciar"}
            onPress={() => {
              store.setVolume(volume() === 0 ? 1 : 0);
            }}
          />
          <Slider
            class="w-28"
            label="Volume"
            value={volume()}
            max={1}
            step={0.01}
            onChange={(v) => store.setVolume(v)}
          />
          <IconButton
            icon="maximize-2"
            label="Tocando agora"
            disabled={idle()}
            onPress={() => store.view.set("now-playing")}
          />
        </View>
      )}
    </View>
  );
}
