#!/usr/bin/env bash
set -euo pipefail

# Compare the schema with migrations plus the same functions applied by the
# deploy step. Keep the synthetic last migration out of the real history.
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/supabase"
cp -R supabase/{config.toml,schemas,migrations} "$work/supabase/"
history="$work/supabase/migrations"
bundle="$history/99991231235959_functions.sql"
cat supabase/schemas/functions/*.sql > "$bundle"

"$@" --workdir "$work"

for file in "$history"/*.sql; do
  target="supabase/migrations/${file##*/}"
  if [[ "$file" != "$bundle" && ! -e "$target" ]]; then
    mv "$file" "$target"
    echo "Created $target"
  fi
done
