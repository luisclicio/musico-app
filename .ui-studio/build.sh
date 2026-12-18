#!/usr/bin/env bash
# Rebuilds the design file and previews/ from this folder's Python.
# Needs python3 and the design tool's executable (for FigCraft: `figcraft` on the PATH, or FIGCRAFT).
set -euo pipefail
cd "$(dirname "$0")"
python3 engine/build.py "$@"
