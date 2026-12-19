#!/usr/bin/env bash
set -euo pipefail

mkdir -p build/web
npm --prefix web run build
godot --headless --import
godot --headless --export-release HTML5 build/web/index.html
