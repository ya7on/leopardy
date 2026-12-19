- Follow the official Godot GDScript style guide: https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/gdscript_styleguide.html
- Use tabs for indentation, UTF-8 encoding, LF line endings, and a single newline at the end of each file.
- Use `snake_case` for files, functions, variables, and signals. Use `PascalCase` for classes, nodes, and enum names. Use `CONSTANT_CASE` for constants and enum members.
- Prefix private variables and methods with a single underscore (`_`).
- Name signals in the past tense, such as `health_changed` or `door_opened`.
- Keep lines under 100 characters, preferably under 80.
- Separate functions and class definitions with two blank lines. Use one blank line to separate logical sections within functions.
- Prefer double quotes for strings. Use single quotes when they avoid unnecessary escaping.
- Use `and`, `or`, and `not` instead of `&&`, `||`, and `!`.
- Use one statement per line and avoid unnecessary parentheses.
- Use trailing commas in multiline arrays, dictionaries, and enums.
- Prefer static typing. Use `:=` when the type is obvious from the initializer; otherwise declare the type explicitly. Specify parameter and return types where appropriate.
- Follow the official declaration order:
  1. `@tool`, `@icon`, `@static_unload`
  2. `class_name`, `extends`, class documentation
  3. Signals
  4. Enums
  5. Constants
  6. Static variables
  7. `@export` variables
  8. Regular variables
  9. `@onready` variables
  10. Static methods
  11. Built-in virtual methods
  12. Overridden custom methods
  13. Public methods
  14. Private methods
  15. Inner classes
- Keep member variables and methods ordered public before private.
- Declare local variables close to their first use.
- Avoid unnecessary abstractions, signals, or APIs without a current use.

## Project rules

- Group exported properties using descriptive `@export_category` annotations.
- Prefer `@export`, `@onready`, and similar mechanisms over `preload` imports whenever applicable.
- Prefer declaring `class_name` in each script file.
- Add concise `##` documentation comments to classes, enums, signals, and public methods, explaining their purpose without restating their names.
- Store permanent signal connections within a scene in its `.tscn`; connect runtime-selected or temporary listeners in code. Never connect the same signal in both places.
