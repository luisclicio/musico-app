import { mount } from "nsh";
import { Application, Window, type WindowRef } from "nsh/desktop";
import { Library, Player } from "musico-nshm";
import { keepPlaying, loadBackground, useDaemon } from "./src/background";
import { quit } from "./src/quit";
import { loadPreferences } from "./src/store";
import { loadLanguage } from "./src/language";
import { startUpdates } from "./src/updates";
import { loadTitleBarMode, titleBarOptions } from "./src/window";
import { LibraryScreen } from "./src/screens/LibraryScreen";

// The engine plays on the sound card from a Rust thread and the library
// lives in the app's data folder; both reach the screen through the bridge
// in crates/musico-nshm.
const library = new Library();

// Before the window opens: it is made with the title bar it had.
await loadTitleBarMode();
await loadLanguage();
await loadPreferences();
await loadBackground();
void startUpdates();

// musicod's player, shared with the terminal, unless the settings or
// `--no-daemon` say to play in this process.
const player = useDaemon() && !Application.launch().args.includes("--no-daemon") ? Player.connect() : new Player();

// Closing the window hides it while the music may go on (the tray brings it
// back); otherwise closing quits. The app runs until it is told to quit.
Application.setQuitMode("explicit");
let main: WindowRef | undefined;

mount(() => (
  <Window id="main" title="Musico" titleBar={titleBarOptions()} minSize={{ width: 360, height: 480 }} defaultSize={{ width: 1180, height: 760 }} restoreBounds
    ref={(w) => (main = w)}
    closeOnPress={false}
    onClosePress={() => (keepPlaying() ? main?.hide() : quit(player))}
  >
    {() => <LibraryScreen player={player} library={library} background />}
  </Window>
));
