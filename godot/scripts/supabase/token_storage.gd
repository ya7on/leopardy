class_name TokenStorage
extends RefCounted
## Stores the refresh token for remembered sign-in.

const TOKEN_PATH := "user://auth.token"


## Returns an empty string when no token is available.
static func load_token() -> String:
	if not FileAccess.file_exists(TOKEN_PATH):
		return ""
	return FileAccess.get_file_as_string(TOKEN_PATH)


## Replaces the stored token after sign-in or rotation.
static func save_token(token: String) -> void:
	var file := FileAccess.open(TOKEN_PATH, FileAccess.WRITE)
	if not file or not file.store_string(token):
		push_warning("Could not save the refresh token.")


## Removes the saved token if present.
static func clear_token() -> void:
	if FileAccess.file_exists(TOKEN_PATH) and DirAccess.remove_absolute(TOKEN_PATH) != OK:
		push_warning("Could not remove the refresh token.")
