# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Status

Musico is a simple, modern music player built with Native Shell (https://nsh.dev, CLI `nsh`). So far the repo holds only the design (`.ui-studio/`); no app code exists yet. First target: Linux desktop (GTK4) and TUI. Windows and Android come later, so layouts must stay responsive.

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
