// The player screen on a silent demo player (fictitious queue, no files):
// what the headless tests open.
import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { Player } from "musico-nshm";
import { PlayerScreen } from "./PlayerScreen";

const player = Player.demo();

mount(() => <Window id="main" title="Musico">{() => <PlayerScreen player={player} folder="/nonexistent" />}</Window>);
