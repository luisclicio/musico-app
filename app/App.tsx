import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { Player } from "musico-nshm";
import { PlayerScreen } from "./src/PlayerScreen";

// The engine plays on the sound card from a Rust thread; its states reach
// the screen through the bridge in crates/musico-nshm.
const player = new Player();

mount(() => <Window id="main" title="Musico">{() => <PlayerScreen player={player} />}</Window>);
