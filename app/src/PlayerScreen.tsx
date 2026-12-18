import { signal, Text, View } from "nsh";
import { Player, type PlayerState } from "musico-nshm";

/** `m:ss`. */
export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Control(props: { label: string; onPress: () => void }) {
  return (
    <View
      role="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 7 }}
      class="bg-secondary"
    >
      <Text class="text-foreground">{props.label}</Text>
    </View>
  );
}

/**
 * The player's screen for `player`, whose states arrive through `onState`
 * once `listen()` runs. `folder` is played by "Tocar uma pasta" (default: the user's music folder).
 */
export function PlayerScreen(props: { player: Player; folder?: string }) {
  const { player } = props;
  const state = signal<PlayerState>(player.state);
  const notice = signal("");
  player.onState((next) => state.set(next));
  void player.listen();

  const openFolder = async () => {
    const folder = props.folder ?? Player.musicFolder();
    notice.set(`Procurando músicas em ${folder}…`);
    const found = await player.playFolder(folder);
    notice.set(found ? "" : `Nenhuma música em ${folder}`);
  };

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16 }} class="bg-background">
      <Text class="text-foreground" style={{ fontSize: 22, fontWeight: "600" }}>
        {state().title || "Nada tocando"}
      </Text>
      <Text class="text-muted-foreground">{state().error || notice() || state().artist}</Text>
      <Text class="text-muted-foreground" testID="time">
        {`${clock(state().position)} / ${clock(state().duration)}`}
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Control label="Anterior" onPress={() => player.previous()} />
        <Control label={state().status === "playing" ? "Pausar" : "Tocar"} onPress={() => player.toggle()} />
        <Control label="Próxima" onPress={() => player.next()} />
      </View>
      <Control label="Tocar uma pasta" onPress={() => void openFolder()} />
    </View>
  );
}
