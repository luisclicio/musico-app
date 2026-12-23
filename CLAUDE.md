# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Status

Musico is a simple, modern music player built with Native Shell (https://nsh.dev, CLI `nsh` 0.10). The first target is Linux desktop (GTK4) and TUI. Windows and Android come later, so layouts must stay responsive.

So far there is a real playback engine, the SQLite library, the library window (desktop GUI) and its terminal layout (TUI). The desktop app runs in the background: closing the window hides it (`App.tsx`, `closeOnPress={false}`, quit mode `explicit`), `src/screens/Background.tsx` sets the tray and its menu and shows a notification when a track starts while the window is away, and the app is single-instance (`nsh.json`). `musico_core::mpris` publishes the real player on MPRIS (media keys, the desktop's media controls). The app plays through `musicod` (`crates/musicod`, `musico_core::daemon`): `Player.connect()` starts it on demand and falls back to a player in the process when it cannot; `new Player()` (setting off, or `--no-daemon`) plays in the process. Another client may replace the queue: `Player.onQueue` gives its files and the store finds them in the library. musicod exits, and the music stops, when its last client leaves (tray's Quit, Q, closing with background off, a closed terminal), even while playing (`daemon::IDLE_EXIT`); with another client open it plays on. A window hidden in the tray is still a client. The volume, mute, shuffle and repeat are the player's (`State`): musicod shares them with every client and keeps them in `$XDG_STATE_HOME/musico/player.json`; a player in the app's process keeps them in the app's storage. Never keep a fraction in the app's storage: in a window nsh's `JSON.parse` reads decimals by the system's locale (`"0.4"` is 0 in pt-BR), so the volume is kept in hundredths.

- `crates/musico-core`:
  - `playback.rs`: pure rules. `apply(Command)` returns an `Effect` (Load/Pause/Resume/Stop/Upcoming) that the backend must carry out. Shuffle is a play `order` over the queue (`at` is the position in it; `index` stays the queue index); `Repeat::One` replays only at a track's natural end, Next still moves on.
  - `engine.rs`: a thread that applies commands, polls the backend and sends every changed `State` to a sink.
  - `backend.rs`: the `Backend` trait, `Clock` (a silent fake used by tests and `Player.demo()`) and `AnyBackend`.
  - `audio/`: symphonia decoding (`probe`, `Decoder`, which outputs stereo f32 and seeks accurately) and cpal `Output`. Opus comes from `symphonia-adapter-libopus` (libopus bundled, built with CMake), registered in `decoder::codecs()`; always decode through that registry, never `symphonia::default::get_codecs()`.
  - `daemon.rs` (Unix): the `musicod` protocol, JSON lines over `socket_path()`. `Request` (a `Command`, shutdown) in; `Event` (the queue, then each `State`) out to every client. `serve` runs the engine (and MPRIS) for the clients; `Client::connect_or_start` starts `musicod` on demand.
  - `mpris.rs` (Linux): `Mpris::spawn(engine.remote())` runs `mpris-server` on a thread of its own under zbus's `block_on`; the engine's sink feeds it with `update`, commands go back through the `Remote`. The volume is not offered there.
  - `library/`: `Library` over rusqlite. Included folders (no nesting), an incremental scan by mtime + size (files that failed are remembered in `unreadable` until they change), accent-insensitive search on a folded `search` column, favorites as playlist id 1 (`kind = 'favorites'`), playlists with contiguous positions, cover thumbnails (256 px JPEG named by content hash) and `watch::Watcher` (debounced `notify`).
- `crates/musico-nshm`: the `Library` class (`library.rs`: async members run on `blocking`, a thread rescans what the watcher reports, `onChange` + `listen()` like the player) and the `Player` class (`player.rs`, `playQueue(tracks, start)` plays library tracks). `new Player()` plays on the sound card; `Player.demo()` is silent. `Library.demo()` is an in-memory library of fictitious tracks (no files), for the headless tests.
- `app/`:
  - `App.tsx`: the entry, with the real player and library.
  - `theme.json`: the theme tokens (`nsh.json` `"theme"`). `DESIGN.md`: the design standards and each screen's motion inventory.
  - `src/ui/`: the styled `ui` layer (one file per family, Lucide icons in `ui/icons/`). Screens import only from `../ui`. `src/Gallery.tsx` shows every component (`nsh run src/Gallery.tsx`).
  - `locales/` (`en.yml`, `pt-BR.yml`): every text on screen, read with `t` from `nsh/i18n` (imported as `tr`). A new text gets a key in both files. `src/language.ts` keeps the language picked (the system's by default).
  - `src/background.ts`, `src/window.ts`: preferences read before `mount` (background, title bar).
  - `src/store.ts`: on-screen state; lists are `resource`s refetched when the library's `onChange` bumps a version.
  - `src/screens/`: the library window (`LibraryScreen`, `Sidebar`, `TrackList`, `PlayerBar`, `Settings`, `dialogs`).
  - `src/tui/`: the terminal layout (`TuiScreen`), which `LibraryScreen` returns when `platform.idiom === "terminal"`. Same store and dialogs; its own keys (the app's selection per pane, not the terminal's focus), bound in components that exist only while no dialog or popup is open.
  - `src/Demo.tsx`: the window on `Player.demo()` and `Library.demo()`, what the headless tests open.

## nsh skills

`.claude/skills/nsh` and `.claude/skills/nsh-design-guides` are nsh's official skills, copied from the `v0.10.1` tag. Update them when nsh is upgraded.
- Read `nsh` before any nsh work. This app is in mixed mode, so start with `references/mixed.md`.
- Read `nsh-design-guides` before any UI work.

Rules from them that the app follows:
- Theme tokens are defined in `nsh.json` `"theme"`, never as raw hex in screens.
- A styled `src/ui/` layer is built before the screens.
- Each screen's motion inventory goes in `app/DESIGN.md`.

One deliberate deviation: our nshm lives in `crates/` instead of `ext/`, so it can share the Cargo workspace with the core.

## Commands

The `justfile` at the root has them all (`just` lists them): `just screenshots` (the README's, from the demo window and the terminal; `scripts/tui-png.py` draws a terminal grid as a PNG), `just run`, `just tui` (another dev port, so both stay open: `nsh run` ends the previous session on its port), `just test`, `just check`, `just stop` (musicod).

- Core tests: `cargo test -p musico-core`. Run a single test with `cargo test -p musico-core <name>`.
- Real sound card (ignored by default, plays muted): `cargo test -p musico-core -- --ignored`.
- Check the bridge: `cargo check -p musico-nshm`.
- Try the daemon without sound: `cargo run -p musicod -- --silent --socket /tmp/m.sock`, then write JSON lines to the socket (`{"type":"command","command":"Next"}`).
- Try MPRIS without sound: `cargo run -p musico-core --example mpris`, then `busctl --user call org.mpris.MediaPlayer2.musico /org/mpris/MediaPlayer2 org.mpris.MediaPlayer2.Player Next` (or the media keys).
- Try the library on a real folder: `cargo run -p musico-core --release --example library -- <dir>`; `--example unreadable -- <dir>` lists the files that fail and why.
- App, run from `app/`:
  - `nsh check`: type-checks the TSX against `.nsh/types/musico-nshm.d.ts`, which is generated from the Rust doc comments.
  - `nsh test`: headless tests (`*.test.tsx`).
  - `nsh test Tui.test.tsx --target tui`: the terminal layout's tests (headless runs are never a terminal, so they return at once there). A terminal screenshot is a JSON grid of cells.
  - `nsh run`: GTK window. `nsh run --target tui` runs the terminal version. Both use musicod: `nsh` does not build it, so run `cargo build -p musicod` first (and again after changing the core; a running daemon keeps the old code until it is shut down). Without it the app plays in its own process. The `--no-daemon` argument (or the setting) skips it.
- `app/tsconfig.json` excludes `target/`: the libopus CMake build writes a `.ts` dependency file there that `nsh check` would otherwise type-check.
- In a terminal, nsh draws a pane's border only on a "card": a box whose children are not all controls or texts. Wrap a pane's content in a plain `View` (see `Frame` in `src/tui/TuiScreen.tsx`).
- Screenshots need a real window (there is no Xvfb): pipe steps into `nsh test src/Demo.tsx --target linux`, e.g. `echo "await app.setColorScheme('dark'); await app.screenshot('/tmp/x.png')" | nsh test src/Demo.tsx --target linux`. Menus are native popups and do not show in them.
- Headless tests default to a 390 pt viewport, below the 820 pt breakpoint: pass `{ width: 1200, height: 800 }` to `open` for the wide layout.
- With no cached build, `nsh test` compiles a headless runner at opt-level 3. With every core in parallel it ran out of memory on a 16 GB machine, so `.cargo/config.toml` limits cargo to 4 jobs (it applies to `nsh` builds too).

## Packaging

`just package` (`scripts/package.sh`) makes `dist/musico-<version>-linux-<arch>/` and its `.tar.gz`. nsh packages the window (`--target linux`) and the terminal (`--target tui`) as two hosts with the same bundle, so the folder has both in `lib/musico/` beside one `nsh/` and `musicod`, and `bin/musico` picks one: the window, or the terminal with `--tui` or without a display. It takes about 12 minutes (two release builds); `MUSICO_PREBUILT=<dir with linux/ and tui/>` reuses nsh's packages.

Releases: a `v*` tag matching `app/nsh.json`'s version runs `.github/workflows/release.yml`, which builds the `.tar.gz` on Ubuntu 24.04 (the oldest base with GTK 4.14), x86_64 and arm64, and publishes them with `SHA256SUMS`, `install.sh` (`scripts/install.sh`, the repository written in for `@REPO@`) and the update manifest (`latest.json`, signed with the `NSH_UPDATE_KEY` secret). A tag can only read the build cache that main saved, so a push to main that changes the dependencies (`Cargo.lock`, `app/nsh.json`, `app/nsh.lock`) runs the build too, publishing nothing, to save it. There are two caches: `target` (rust-cache) and `app/target`, kept whole by `actions/cache` because nsh builds the window and the terminal there from two generated workspaces, which rust-cache would prune. The push stops early when main already has both (a release commit: their keys ignore Musico's version). The package is one flat folder (`musico`, `musico-gui`, `musico-tui`, `musicod`, `nsh/`, `share/`) because nsh's updater replaces the folder holding the running executable. The script installs it per user into `~/.local/share/musico/app`, links `~/.local/bin/musico` and the `.desktop`; run again, it updates. Try it without GitHub: `MUSICO_DOWNLOAD=file:///dir/with/the/files sh scripts/install.sh --version <v>` (use a throwaway `HOME`).

The landing page (GitHub Pages, `https://luisclicio.github.io/musico-app/`): static files in `site/` (`index.html` in English, `pt-BR/index.html`, the CSS in the app's dark theme); `.github/workflows/pages.yml` copies in the README's screenshots and Figtree and publishes it. Keep the two pages' texts in step. Its design is the `06 Landing` page in `.ui-studio`. `just site` serves it.

Updates in the app: `src/updates.ts` on `nsh/updater` (`nsh.json` `"updater"`: GitHub, `publicKey`), shown in Settings > Updates (window and terminal); checks at startup and daily unless turned off. Before restarting into an update the app asks an idle musicod to exit (`Player.retireDaemon`), and quitting with an update waiting stops it, so the next start runs the new one. The signing key's secret half is not in the repository (the maintainer keeps it, and the `NSH_UPDATE_KEY` secret holds a copy); a development run never finds updates.

The terminal host does not read `LANG`: `Player.systemLocale()` reads it and `src/language.ts` applies it there.

## The TSX ↔ Rust bridge

A JS `Callback` may only be called on nsh's engine thread, and that thread runs tokio. So the engine thread's sink pushes each state into a `tokio::sync::mpsc` channel. `Player.listen()` is an async member, which makes it a task on the engine thread; it drains the channel and `post`s each state to the `onState` listeners. TSX calls `player.listen()` once at startup.

Values that cross into JS use `#[derive(JsObject)]` for structs and `#[derive(PropEnum)]` for string enums. Every public item needs a doc comment, because the comment becomes its TS declaration.

`crates/musico-nshm` is a member of the root Cargo workspace. It is listed in `app/nsh.json` by path (`../crates/musico-nshm`), and `nsh` builds the app's hosts in `app/target`.

## Planned architecture (agreed, not yet built)

- **Cargo workspace + mixed nsh project:**
  - `crates/musico-core`: the engine. Audio via symphonia + cpal (gapless), SQLite via rusqlite in `nsh_core::data_dir()`, scanning plus inotify watching (`notify`), queue, playlists, favorites, MPRIS.
  - `crates/musicod`: daemon binary that wraps the core.
  - `crates/musico-nshm`: nshm bridge that exposes the core to TSX.
  - `app/`: TSX UI. One codebase for GUI and TUI, branching on `platform.idiom === "terminal"`.
- **Daemon:** `musicod` starts on demand. Clients talk to it with line-delimited JSON over `$XDG_RUNTIME_DIR/musico.sock`. `--no-daemon` runs the core in-process behind the same API (only the transport differs).
- **Library model:** folders, tracks, playlists, favorites (a fixed, undeletable playlist) and covers (embedded tag art, then `cover.jpg`/`folder.jpg`, with thumbnails in `cache_dir`). There is deliberately no artist/album browsing. Search covers title, artist and filename.
- **Tray:** lives in the GUI process via `Tray.set`. Closing the window hides it (`closeOnPress={false}`, `quitMode: "explicit"`), and the app is single-instance. On GNOME the tray needs the AppIndicator extension.
- **Formats:** MP3, FLAC, OGG/Opus, M4A/AAC and WAV. There is no streaming, M3U, global shortcuts or ReplayGain in v1.
- **Audio (decided):** we use our own symphonia + cpal, not nsh's `AudioPlayer`. In nsh 0.10, `AudioPlayer` is a `gtk::MediaFile` on the GTK main loop: it has no audio in the TUI, cannot run in `musicod`, has no gapless and needs the system's GStreamer plugins. `MediaSession` (MPRIS) is not in 0.10, so MPRIS will come from a crate such as `mpris-server` in the core.
- **Gapless:** a feeder thread decodes into an `rtrb` ring. At the end of a track it splices the upcoming one into the same stream when the sample rate matches; otherwise the engine opens a new stream. A seek or a manual skip rebuilds the stream. There is no resampling: a track opens a stream at its own rate.
- **Verified in nsh 0.10.1:** the tray is a StatusNotifierItem (Plasma shows it; GNOME needs the AppIndicator extension), notifications go through `org.freedesktop.Notifications`, and `singleInstance` hands a second launch to `Application.on("secondInstance")`.

## Design (`.ui-studio/`)

Mockups are generated from Python. Never edit `design.figcraft` or `previews/` by hand.

- Build: `FIGCRAFT=/path/to/figcraft.AppImage ./.ui-studio/build.sh`
- Fast check (draws and resolves links, no render): add `--no-render`. Pieces without a link are listed in `.ui-studio/build/unlinked.txt`.
- Icons need `npm i --prefix .ui-studio` (lucide-static).
- Where things live:
  - `tokens.py`: Native Shell gallery theme, with the app's blue brand (`#7AAEFF` dark, `#3D7EEA` light; the other primaries are settings, drawn in page 05). Dark by default, Adwaita Sans/Mono. The app ships Figtree (`app/src/ui/fonts`); the mockups keep Adwaita Sans, which the renderer has.
  - `shell.py`: sample data and shared pieces (sidebar, player bar, track list). `ACC` is the accent taken from the playing cover.
  - `screens/{desktop,responsive,tui}.py`: one module per page.
  - `links.py`: click routing.
- The TUI is drawn on an 8×16 cell grid. Use non-breaking spaces for alignment, because the renderer trims normal spaces.
- The copied engine has local fixes: relative `m` in SVG paths, `SILENT_LABELS` in `build.py`, and fields without a border in `kit.py`.
- UI text in the mockups is Brazilian Portuguese. Sample data is fictitious.

## Conventions

- **Desktop and TUI keep feature parity.** A feature added to one (a setting, an action on a track, the queue) is added to the other in the same change, with its key in the TUI help.
- **No control hides without a path to it.** When a layout narrows (window or terminal), a control that leaves the screen stays reachable another way (a menu, the now-playing page, an overlay, a key). Design the narrow layout in `.ui-studio` before building it.

- Commits follow Conventional Commits, in English. Never add an AI co-author trailer.
