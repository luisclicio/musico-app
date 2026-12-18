import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { Library, Player } from "musico-nshm";
import { loadPreferences } from "./src/store";
import { loadTitleBarMode, titleBarOptions } from "./src/window";
import { LibraryScreen } from "./src/screens/LibraryScreen";

// The engine plays on the sound card from a Rust thread and the library
// lives in the app's data folder; both reach the screen through the bridge
// in crates/musico-nshm.
const player = new Player();
const library = new Library();

// Before the window opens: it is made with the title bar it had.
await loadTitleBarMode();
await loadPreferences();

mount(() => (
  <Window id="main" title="Musico" titleBar={titleBarOptions()} minSize={{ width: 360, height: 480 }} defaultSize={{ width: 1180, height: 760 }} restoreBounds>
    {() => <LibraryScreen player={player} library={library} />}
  </Window>
));
