import { mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";
import { Player, type PlayerState } from "musico-nshm";

// Prototype of the bridge: the engine runs on a Rust thread and its states
// reach TSX through `player.onState`, forwarded by `player.listen()`.
const player = new Player();
void player.listen();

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

function App() {
  const state = signal<PlayerState>(player.state);
  player.onState((next) => state.set(next));
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16 }} class="bg-background">
      <Text class="text-foreground" style={{ fontSize: 22, fontWeight: "600" }}>
        {state().title || "Nada tocando"}
      </Text>
      <Text class="text-muted-foreground">{state().artist}</Text>
      <Text class="text-muted-foreground" testID="time">
        {`${clock(state().position)} / ${clock(state().duration)}`}
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Control label="Anterior" onPress={() => player.previous()} />
        <Control label={state().status === "playing" ? "Pausar" : "Tocar"} onPress={() => player.toggle()} />
        <Control label="Próxima" onPress={() => player.next()} />
      </View>
    </View>
  );
}

mount(() => <Window id="main" title="Musico">{App}</Window>);
