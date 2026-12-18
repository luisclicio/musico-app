// The library window on a silent demo player and a library of fictitious
// tracks in memory (no files): what the headless tests open.
import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { Library, Player } from "musico-nshm";
import { loadPreferences } from "./store";
import { loadLanguage } from "./language";
import { loadTitleBarMode, titleBarOptions } from "./window";
import { LibraryScreen } from "./screens/LibraryScreen";

const player = Player.demo();
const library = Library.demo();

await loadTitleBarMode();
await loadLanguage();
await loadPreferences();

mount(() => (
  <Window id="main" title="Musico" titleBar={titleBarOptions()}>
    {() => <LibraryScreen player={player} library={library} />}
  </Window>
));
