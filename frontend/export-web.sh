#!/usr/bin/env bash
set -euo pipefail

mkdir -p build/web
godot --headless --import
godot --headless --export-release HTML5 build/web/index.html
