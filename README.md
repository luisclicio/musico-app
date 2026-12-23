<p align="center">
  <img src="app/assets/icon.svg" width="96" alt="">
</p>

<h1 align="center">Musico</h1>

<p align="center">
  A simple, modern music player for your own files: a desktop window and a terminal app, sharing one player.<br>
  <a href="README.pt-BR.md">Leia em português</a>
</p>

![Musico's library, in the dark theme](docs/screenshots/en-library.png)

Musico plays the music in the folders you give it. There are no accounts, no streaming and no artist or album pages: just your tracks, your folders, your favorites and your playlists. It keeps playing in the background, sits in the tray, answers the media keys, and the same player can be driven from the window and from a terminal at once.

Built with [Native Shell](https://nsh.dev) (TSX on a Rust core). Linux first; Windows and Android are planned.

## Features

**Library**
- Add folders and Musico finds every song in them and in their subfolders. New, changed and deleted files are picked up while it runs.
- MP3, FLAC, OGG Vorbis, Opus, M4A/AAC, ALAC and WAV.
- Covers from the files' tags, or from a `cover.jpg` / `folder.jpg` beside them.
- Browse all tracks, by folder, your favorites or a playlist.
- Search by title, artist or file name, accents ignored.
- Optionally hide repeated copies of a song (same title, artist and length).

**Playing**
- Gapless playback between tracks of the same sample rate.
- Shuffle, repeat all, repeat one, and a queue you can reorder by dragging, move and clear.
- A now-playing page with the large cover, the queue and the full controls.
- The app takes its accent colour from the playing cover, and the cover, blurred, lights the now-playing page and the player bar. Both can be turned off.
- Volume, mute, shuffle and repeat are remembered.
- Updates itself: Musico checks GitHub once a day (it can be turned off), downloads the new version when you ask and installs it on restart or when you quit. Updates are signed.

**Playlists and favorites**
- Favorite any track; favorites are a playlist that is always there.
- Create, rename and delete playlists; add tracks from a track's menu.
- Track details: album, year, genre, format, bit rate, size and file, with buttons to copy the path and show it in its folder.

**In the background**
- Closing the window keeps the music playing; Musico stays in the tray.
- A notification shows the next track while the window is away.
- MPRIS: the media keys and the desktop's media controls work.
- `musicod`, a small player service, starts on demand: the window and the terminal control the same player, and one can be closed while the other keeps going. Quitting the last one stops the music and the service. It can be turned off to play inside the app itself.

**Look and feel**
- Dark, light or the system's theme; five app colours (blue, lime, violet, coral, aqua).
- English and Portuguese, following the system or picked in the settings.
- The app's own title bar or the system's.
- Responsive: from a large window down to a narrow one, no control is lost.

| Now playing | Settings |
|---|---|
| ![The now-playing page](docs/screenshots/en-now-playing.png) | ![The settings](docs/screenshots/en-settings.png) |

| Light theme | Narrow window |
|---|---|
| ![The library in the light theme](docs/screenshots/en-library-light.png) | <img src="docs/screenshots/en-narrow.png" alt="A narrow window" width="260"> |

## In a terminal

`musico --tui` runs the same app in a terminal, with every feature of the window: the library, search, playlists, favorites, the queue, the now-playing page (with the cover drawn in cells) and the settings.

![Musico in a terminal](docs/screenshots/en-terminal-library.png)

![The now-playing page in a terminal](docs/screenshots/en-terminal-now-playing.png)

### Keys

Press `?` in the terminal for this list.

| Keys | Action |
|---|---|
| `space` | Play / pause (with nothing playing, plays the list) |
| `n` `p` | Next / previous track |
| `←` `→` | Back / forward 5 s |
| `+` `-` `0` | Volume up / down, mute |
| `s` `r` | Shuffle / repeat |
| `f` | Favorite the track |
| `a` | Add to a playlist |
| `i` | Track details |
| `x` | Remove from the playlist or the queue |
| `K` `J` `C` | Move up / down in the queue, clear the queue |
| `enter` | Play the selected track |
| `↑` `↓` / `j` `k` | Move the selection |
| `tab` | Switch pane |
| `1` `2` `3` `4` | Tracks, folders, favorites, playlists |
| `,` `o` | Settings / add a folder |
| `/` | Search |
| `q` | Show the queue |
| `t` | Now playing |
| `m` `N` | Playlist menu / new playlist |
| `Q` | Quit |

In the window, `space` plays and pauses, `Ctrl+F` goes to all tracks to search, and `Ctrl+N` creates a playlist.

## Install

```sh
curl -fsSL https://github.com/luisclicio/musico-app/releases/latest/download/install.sh | sh
```

This installs Musico for your user, with no root: the app in `~/.local/share/musico`, the `musico` command in `~/.local/bin` and an entry in the app menu. Run it again to update; `sh -s -- --uninstall` removes it (your library and settings stay). There are builds for x86_64 and arm64; the `.tar.gz` files are also on the [Releases](https://github.com/luisclicio/musico-app/releases) page.

The window needs GTK 4.14 or later and GStreamer, which distributions from 2024 on have (Ubuntu 24.04, Debian 13, Fedora 40, Arch). The terminal version needs neither.

```sh
musico               # the window
musico --tui         # the terminal (also without a display)
musico --no-daemon   # play inside the app, without musicod
```

On GNOME, the tray icon needs the AppIndicator extension.

## Build from source

You need Rust, CMake (Opus is built from source), the ALSA headers, GTK 4, [`just`](https://just.systems) and the Native Shell CLI, [`nsh`](https://nsh.dev) 0.10.

```sh
just run        # the window, with musicod built first
just tui        # the terminal version
just demo       # a demo window with fictitious tracks and a silent player
just test       # every test: the core, the app (headless) and the terminal
just package    # dist/musico-<version>-linux-<arch>/ and its .tar.gz
```

`just` lists the other commands.

### How it is made

- `crates/musico-core`: the engine, in Rust. Decoding with Symphonia (and libopus), output with cpal, the SQLite library, folder watching, MPRIS and the `musicod` protocol.
- `crates/musicod`: the player service. Clients talk to it in JSON lines over a Unix socket.
- `crates/musico-nshm`: the bridge that gives the core to the TSX app.
- `app/`: the interface, one TSX codebase for the window and the terminal.
- `.ui-studio/`: the mockups, generated from Python.

The screenshots come from the demo window (`just screenshots`); the tracks in them are fictitious.

## Website

<https://luisclicio.github.io/musico-app/> (`just site` builds it locally).

## License

[MIT](LICENSE). The app ships the Figtree font, under the SIL Open Font License.
