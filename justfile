# Musico's commands. `just` lists them.

set positional-arguments

default:
    @just --list --unsorted

# The window (GTK), with musicod built first. Extra arguments go to nsh run.
run *args: daemon
    cd app && nsh run "$@"

# The terminal version, on its own dev port so the window can stay open.
tui *args: daemon
    cd app && nsh run --target tui --port 8791 "$@"

# The window playing in its own process, without musicod.
run-local:
    cd app && nsh run -- --no-daemon

# The demo window (fictitious tracks, silent player).
demo:
    cd app && nsh run src/Demo.tsx

# The components gallery.
gallery:
    cd app && nsh run src/Gallery.tsx

# Builds musicod (nsh does not); a running one keeps its code until `just stop`.
daemon:
    cargo build -q -p musicod

# Stops the running musicod, if any.
stop:
    #!/usr/bin/env python3
    import os, socket
    path = os.path.join(os.environ.get("XDG_RUNTIME_DIR", "/tmp"), "musico.sock")
    try:
        s = socket.socket(socket.AF_UNIX)
        s.connect(path)
        s.sendall(b'{"type":"shutdown"}\n')
        print("musicod: stopping")
    except OSError:
        print("musicod: not running")

# Type-checks the app and the bridge.
check:
    cargo check -p musico-nshm -p musicod
    cd app && nsh check

# Every test: the core, the app (headless) and the terminal layout.
test: test-core test-app test-tui

# The core's tests; a name runs only the matching ones.
test-core *name:
    cargo test -p musico-core "$@"

# The app's headless tests; a file runs only it.
test-app *file:
    cd app && nsh test "$@"

# The terminal layout's tests.
test-tui:
    cd app && nsh test Tui.test.tsx --target tui

# The core's tests on the real sound card (at volume 0).
test-sound:
    cargo test -p musico-core -- --ignored

# A screenshot of the demo window: `just shot /tmp/x.png dark 1200 800`.
shot path scheme="dark" width="1200" height="800":
    cd app && echo "await app.setViewport({{width}}, {{height}}); await app.wait(800); await app.setColorScheme('{{scheme}}'); await app.screenshot('{{path}}')" | nsh test src/Demo.tsx --target linux

# The library on a real folder (scan, counts, timings).
library dir:
    cargo run -p musico-core --release --example library -- "{{dir}}"

# The files of a folder that fail to read, and why.
unreadable dir:
    cargo run -p musico-core --release --example unreadable -- "{{dir}}"

# A silent player on MPRIS, to try the media keys.
mpris:
    cargo run -p musico-core --example mpris

# Rebuilds the mockups (FIGCRAFT must point at the figcraft AppImage).
mockups *args:
    ./.ui-studio/build.sh "$@"

# Linux package in dist/: `musico` (window) and `musico --tui` (terminal) in one folder and .tar.gz
package out="dist":
    ./scripts/package.sh {{out}}

# The README's screenshots, from the demo window: docs/screenshots/.
screenshots:
    ./scripts/screenshots.sh

# Serve the landing page on http://127.0.0.1:8000 (copies in the screenshots and the font)
site:
    rm -rf site/screenshots && cp -r docs/screenshots site/screenshots && cp app/src/ui/fonts/Figtree.ttf site/
    python3 -m http.server 8000 --bind 127.0.0.1 --directory site
