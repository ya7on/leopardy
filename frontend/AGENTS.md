# Project rules

These rules apply to the Godot project in `frontend/`. All paths below are relative to that directory.

## Project structure

- Store scenes in `scenes/` and scripts in `scripts/`.
- Add purpose-based subdirectories as needed; do not scaffold unused systems.
- Use `snake_case` for files and directories, and `PascalCase` for node names and classes.
- Treat `assets/` as user-owned: create, edit, move, or delete content there only when explicitly requested. Keep editable originals in `assets/sources/` (hidden with `.gdignore`) and game-ready exports in `assets/exports/`.
- Do not manually edit `.godot/` or generated `.uid` and `.import` files.
- Change `project.godot` only when the task requires project settings or Input Map changes.

## GDScript

- Before creating or modifying any `.gd` file, read `docs/code-style.md` and follow its conventions.
- Apply these conventions to all new and modified GDScript code.

## Engineering principles

- Prefer the simplest solution that satisfies the current requirements.
- Follow YAGNI: do not design or implement functionality for hypothetical future needs.
- Avoid speculative abstractions, unnecessary configuration, fallback logic, and defensive checks for conditions already guaranteed by the project.
- Trust established invariants and contracts. Validate external or untrusted input, but do not add redundant checks throughout internal code.
- Keep changes focused on the requested task. Do not refactor unrelated code without a concrete reason.

## Documentation

- Before changing code or scenes, read `docs/code-map.md` and the relevant sections of `docs/runtime.md`.
- Keep `docs/code-map.md` as a concise guide to source locations, responsibilities, and entry points.
- Describe implemented behavior and interactions in `docs/runtime.md`.
- Update affected sections when documented behavior, responsibilities, or entry points change. Remove outdated information and avoid duplication.
- Write in English. Document existing implementation, not plans.
