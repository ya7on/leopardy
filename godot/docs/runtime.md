# Runtime

Open `godot/project.godot` in Godot 4.8 and press F5. The main scene displays
a centered sign-in form. The button submits the email and password to
Supabase Auth. The form clears the password and displays the result in place.
The session lasts only in memory and is lost on restart or browser reload.

## Local sign-in

Run `make start` from the repository root to provision the
[local account](../../docs/telegram-access.md#local-sign-in).
Use the API URL and publishable key from `npx supabase@3.6.0 status`
to create `godot/supabase.cfg` before launching or exporting the project.

```ini
[supabase]
url="http://127.0.0.1:54321"
publishable_key="sb_publishable_..."
```

Git ignores this file, but the Web export includes it. Use only public
settings. Never put a secret or service role key in this file.
Without it, the form reports that sign-in is not configured.

Try an incorrect password, then retry with the local account's password.
The form should show a credentials error and then a success message.

## Localization

Godot uses the system locale to select Russian or English. Other languages
fall back to English. To preview Russian, run `godot --path godot --language ru`
from the repository root.

Edit `translations/translations.csv` and let Godot reimport it. Commit the
generated `.translation` files with the CSV so the first launch can load them.

## Web export

Install the matching Godot Web export templates. From the repository root,
run the following commands.

```sh
mkdir -p godot/build/web
godot --headless --path godot --import
godot --headless --path godot --export-release HTML5
python3 -m http.server 5173 --bind 127.0.0.1 --directory godot/build/web
```

Open [the local preview](http://127.0.0.1:5173/). Rebuild the Web export
after changing the Supabase settings.
