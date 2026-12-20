# Runtime

Open `godot/project.godot` in Godot 4.8 and press F5. The main scene displays
a centered sign-in form. Click the sign-in button or press Enter in either
field to submit the credentials to Supabase Auth. The form ignores repeated
submissions while waiting and clears the password after each attempt.
Successful sign-in opens the games screen.
The session lasts only in memory and is lost on restart or browser reload.

## Local sign-in

Run `make start` from the repository root to provision the
[local account](../../docs/telegram-access.md#local-sign-in).
F5 and debug exports use the local Supabase URL and publishable key from
the `.debug` overrides in `project.godot`. The client requires HTTPS by
default. Debug builds set `supabase/allow_http` to `true` for local HTTP
development. Release exports use the production Supabase URL and publishable
key over HTTPS. Use debug builds for local sign-in tests.

Project settings can be read from exported builds. Never put a secret or
service role key there.

Try an incorrect password, then retry with the local account's password.
The form should show a credentials error and then give way to **My games**.
The screen calls `list-games` once and lists game names in server order.
The local account should see **Тестовая игра**. Games without a name appear
as **Untitled**. The screen shows a message while loading, when the list
is empty or when the request fails. An invalid game entry triggers the same
error message as a failed request.

Each successful sign-in also triggers one `POST /functions/v1/get-me` request.
In a debug build, look for `get-me` in the Godot Output panel or browser
console. The local account should see HTTP 200, its user ID, the `player`
role and the `game.play` permission. For HTTP errors, `error` contains the server's
JSON object unchanged. A status of 0 means there was no HTTP response.
An invalid success payload produces a debug warning. The result does not
change the screen.

## Localization

Godot uses the system locale to select Russian or English. Other languages
fall back to English. To preview Russian, run `godot --path godot --language ru`
from the repository root.

Edit `translations/translations.csv` and let Godot reimport it. Commit the
generated `.translation` files with the CSV so the first launch can load them.

## Local Web preview

Install the matching Godot Web export templates. From the repository root,
run the following commands.

```sh
mkdir -p godot/build/web
godot --headless --path godot --import
godot --headless --path godot --export-debug HTML5
python3 -m http.server 5173 --bind 127.0.0.1 --directory godot/build/web
```

Open [the local preview](http://127.0.0.1:5173/). Rebuild the Web export
after changing the Supabase settings.
