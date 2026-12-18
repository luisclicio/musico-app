import { mount } from "nsh";
import { Application, Window, type WindowRef } from "nsh/desktop";
import { Library, Player } from "musico-nshm";
import { keepPlaying, loadBackground } from "./src/background";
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
await loadBackground();

// Closing the window hides it while the music may go on (the tray brings it
// back); otherwise closing quits. The app runs until it is told to quit.
Application.setQuitMode("explicit");
let main: WindowRef | undefined;

mount(() => (
  <Window id="main" title="Musico" titleBar={titleBarOptions()} minSize={{ width: 360, height: 480 }} defaultSize={{ width: 1180, height: 760 }} restoreBounds
    ref={(w) => (main = w)}
    closeOnPress={false}
    onClosePress={() => (keepPlaying() ? main?.hide() : Application.quit())}
  >
    {() => <LibraryScreen player={player} library={library} background />}
  </Window>
));
