# Working on Leopardy

## Before editing

- Treat questions and proposals as discussion. Wait for an explicit request to implement.
- Study similar code and follow its approach. If you find no precedent, need to depart
  from it or encounter a serious limitation in the requested approach, stop before
  implementing. Explain why, compare options, recommend one and wait for the user's
  decision, even for a small change.
- Ask before adding dependencies or making significant architectural changes.
- Keep modules small and use the simplest solution for the current task.
  Suggest unrelated improvements separately.
- Write docs, comments and identifiers in English. Keep the UI available in Russian and English.
- Run tests only against local services. Mock external providers. Never use production credentials.
- Create, edit, move or delete files in `godot/assets/` only on explicit request.

## What to read and update

Before editing, read the relevant sections of every guide that matches the task.
Update a guide only when its condition below is met or the user explicitly requests it.
Edit only the affected sections and preserve the guide's scope and level of detail.

| Task | Guide | When to update |
| --- | --- | --- |
| Any Godot change | [Client architecture](docs/godot/architecture.md) | Project structure, entry points, screen flow, component responsibilities or interactions change. |
| GDScript or scene signals | [GDScript conventions](docs/godot/code-style.md) | GDScript or signal wiring conventions change. |
| Godot assets | [Assets](docs/godot/assets.md) | Rules for organizing, creating or exporting assets change. |
| Supabase functions, SQL, migrations or tests | [Access and transactions](docs/supabase/architecture.md) | Access, ownership, transaction, error handling or testing rules change. |
| Supabase functions, SQL, migrations or tests | [TypeScript and SQL conventions](docs/supabase/code-style.md) | TypeScript, SQL or repository conventions change. |
| Game mechanics, requests or events | [Game rules](docs/game/rules.md) | Gameplay rules change. |
| Game mechanics, requests or events | [API](docs/game/api.md) | Endpoints or events are added or removed, or their contracts change. |
| Local setup, checks or deployment | [Development](docs/development.md) | Setup requirements, local workflows, checks or deployment steps change. |

## Checks and pull requests

- Test observable behavior and add regression tests for bug fixes.
- Run only relevant [checks](docs/development.md#checks). For Supabase, run `make check`
  from the repository root. For docs alone, verify content and links.
- Keep one active branch and PR per conversation. Push all subsequent changes to
  the same branch and update the PR title and description as needed. Start a new
  branch and PR only when the previous PR is merged or closed, or the user
  explicitly requests it.
- After checks pass, make focused Conventional Commits and push. Open each PR
  as ready for review with a summary of changes and checks.
- Return the PR link immediately. Do not wait for CI, poll, set reminders or
  schedule another task. Resume automatically only if a CI failure event arrives.
- Merge or enable auto-merge only on explicit request. Require passing CI before merging.
  If asked to merge while checks are pending, use GitHub auto-merge when it enforces them.
  Update the branch from `main` only when needed.
