// The library window on a silent demo player and a library of fictitious
// tracks in memory (no files): what the headless tests open.
import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { Library, Player } from "musico-nshm";
import { LibraryScreen } from "./screens/LibraryScreen";

const player = Player.demo();
const library = Library.demo();

mount(() => (
  <Window id="main" title="Musico">
    {() => <LibraryScreen player={player} library={library} />}
  </Window>
));
