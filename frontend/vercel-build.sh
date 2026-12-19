#!/usr/bin/env bash
set -euo pipefail

version=4.8
release="https://github.com/godotengine/godot-builds/releases/download/$version-stable/Godot_v$version-stable"
tools=$(mktemp -d)
export XDG_DATA_HOME="$tools"
templates="$tools/godot/export_templates/$version.stable"

curl -fsSL --retry 3 "${release}_linux.x86_64.zip" -o "$tools/editor.zip"
curl -fsSL --retry 3 "${release}_export_templates.tpz" -o "$tools/templates.tpz"
(
  cd "$tools"
  sha256sum --check <<'EOF'
df6cc1aa1dab73ae61bfe9607a4cbcd8e9d8312f1c2792bc7234c2c3bb3b8893  editor.zip
b8469c093e25fab3b78c8e3e12474cd962550116ba363eac7bb83adc9c730c78  templates.tpz
EOF
  unzip -q editor.zip
  mkdir -p bin
  mv "Godot_v$version-stable_linux.x86_64" bin/godot
  unzip -qj templates.tpz templates/web_nothreads_release.zip -d "$templates"
)

PATH="$tools/bin:$PATH" bash export-web.sh
