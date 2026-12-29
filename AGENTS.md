# Instructions for Leopardy

## Before editing

- Tell the user which information is necessary. Give the user your recommendations. Examine the response.
  Without a clear instruction from the user, do not change the code.
- First, find an example in the code for the same type of task. Use the same method.
- If there is no example, stop before you write code.
  If a different method is necessary, stop before you write code.
  If you cannot use the specified method, stop before you write code.
  If you cannot complete an important part of the task with this method, stop before you write code.

  When you stop, give the cause of the problem. Compare the alternatives. Recommend one alternative.
  Wait for the decision of the user. Obey this rule for small changes also.
- Get approval before you add a dependency or make an important change to the architecture.
- Keep modules small. Use the solution with the minimum complexity for this task.
  Give other recommendations in a different section.
- Write documentation, comments and identifiers in English. Keep the UI available in Russian and English.
- For documentation and code comments, use the [ASD-STE100 Issue 9 skill](.agents/skills/asd-ste100/SKILL.md).
  Use it for new text, changes and inspections.
- Use only local services for tests. Use mocks for external providers. Do not use production credentials.
- Without a clear instruction from the user, do not make, change, move or delete files in `godot/assets/`.

## Guides for each task

Before you edit files, read the applicable sections of each guide for the task.
Update a guide only for changes in the last column or on a clear instruction from the user.
Change only the applicable sections. Keep the scope and the level of detail of the guide.

| Task | Guide | When to update the guide |
| --- | --- | --- |
| All Godot tasks | [Client architecture](docs/godot/architecture.md) | Project structure, entry points, screen sequence, component functions or interactions |
| GDScript or scene signals | [GDScript conventions](docs/godot/code-style.md) | GDScript conventions or signal connections |
| Godot assets | [Assets](docs/godot/assets.md) | Rules for asset locations, creation or export |
| Supabase functions, SQL, migrations or tests | [Access and transactions](docs/supabase/architecture.md) | Rules for access, ownership, transactions, errors or tests |
| Supabase functions, SQL, migrations or tests | [TypeScript and SQL conventions](docs/supabase/code-style.md) | TypeScript, SQL or repository conventions |
| Game mechanics, requests or events | [Game rules](docs/game/rules.md) | Rules of the game |
| Game mechanics, requests or events | [API](docs/game/api.md) | New or removed endpoints or events, or changes to their contracts |
| Local setup, checks or deployment | [Development](docs/development.md) | Setup requirements, local procedures, checks or deployment steps |

## Checks and pull requests

- Do tests of observable behavior. For each bug fix, add a regression test.
- Do only the applicable [checks](docs/development.md#checks).
  For Supabase changes, run `make check` from the repository root.
  If only the documentation changes, examine the content and the links.
- Keep one active branch and one pull request (PR) for each conversation.
  Push subsequent changes to this branch. Update the PR title and description as necessary.
  If the last PR has the `Open` status, do not start a new branch or PR without clear user instructions.
- After the checks give satisfactory results, make commits with Conventional Commits.
  Keep only related changes in each commit. Push the commits.
  Open the PR with the “Ready for review” status. Include a summary of the changes and checks.
- Use the Conventional Commits format for each PR title.
  Use the issue ID from the task tracker as the scope, for example `feat(LEO-10): implement the banana effect`.
  Put only the same issue ID on the first line of the PR description.
  Use the format `PROJECT-NNNN`, for example `LEO-10`.
- Give the PR link immediately. Do not wait for CI. Do not poll CI.
  Do not set reminders. Do not schedule a new task.
  If you do not receive a CI failure event, do not continue automatically.
- Without a clear instruction from the user, do not merge or enable auto-merge.
  Before the merge, make sure that all CI checks have satisfactory results.
  If the user tells you to merge during CI, make sure that auto-merge waits for the necessary checks.
  If it does, use GitHub auto-merge.
  Only when an update from `main` is necessary, update the branch.
