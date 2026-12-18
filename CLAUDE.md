# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Status

Musico is a simple, modern music player built with Native Shell (https://nsh.dev, CLI `nsh` 0.10). The first target is Linux desktop (GTK4) and TUI. Windows and Android come later, so layouts must stay responsive.

So far the code is the scaffolding plus a bridge prototype:
- `crates/musico-core` simulates playback on a clock thread (no real audio yet).
- `crates/musico-nshm` exposes a `Player` class.
- `app/App.tsx` is a minimal player screen.

## Commands

- Core tests: `cargo test -p musico-core`. Run a single test with `cargo test -p musico-core <name>`.
- Check the bridge: `cargo check -p musico-nshm`.
- App, run from `app/`:
  - `nsh check`: type-checks the TSX against `.nsh/types/musico-nshm.d.ts`, which is generated from the Rust doc comments.
  - `nsh test`: headless tests (`*.test.tsx`).
  - `nsh run`: GTK window. `nsh run --target tui` runs the terminal version.
- With no cached build, `nsh test` compiles a headless runner at opt-level 3. With every core in parallel it ran out of memory on a 16 GB machine, so `.cargo/config.toml` limits cargo to 4 jobs (it applies to `nsh` builds too).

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
- **To decide:** nsh's source has a built-in `AudioPlayer` (streams long audio) and a `MediaSession` (MPRIS on Linux), in `nsh-core/src/runtime/{audio,media_session}.rs`. Check whether they exist in 0.10 and whether they fit before writing symphonia/cpal and MPRIS by hand. They only run inside the nsh process, not inside `musicod`.
- **Risk:** the nsh docs on tray, single-instance and Storage were only partly read, so verify those APIs in nsh's source before relying on them. Prototype the nshm-to-TSX event bridge (background threads pushing state) first.

## Design (`.ui-studio/`)

Mockups are generated from Python. Never edit `design.figcraft` or `previews/` by hand.

- Build: `FIGCRAFT=/path/to/figcraft.AppImage ./.ui-studio/build.sh`
- Fast check (draws and resolves links, no render): add `--no-render`. Pieces without a link are listed in `.ui-studio/build/unlinked.txt`.
- Icons need `npm i --prefix .ui-studio` (lucide-static).
- Where things live:
  - `tokens.py`: Native Shell gallery theme. Dark by default, lime brand `#C4EC6A`, Adwaita Sans/Mono.
  - `shell.py`: sample data and shared pieces (sidebar, player bar, track list). `ACC` is the accent taken from the playing cover.
  - `screens/{desktop,responsive,tui}.py`: one module per page.
  - `links.py`: click routing.
- The TUI is drawn on an 8×16 cell grid. Use non-breaking spaces for alignment, because the renderer trims normal spaces.
- The copied engine has local fixes: relative `m` in SVG paths, `SILENT_LABELS` in `build.py`, and fields without a border in `kit.py`.
- UI text is Brazilian Portuguese. Sample data is fictitious.

## Conventions

- Commits follow Conventional Commits, in English. Never add an AI co-author trailer.
