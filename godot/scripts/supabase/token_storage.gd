class_name TokenStorage
extends RefCounted
## Stores one refresh token per Supabase project in user://.

var _path: String


func _init(url: String) -> void:
	_path = "user://auth-%s.token" % url.sha256_text()


## Returns an empty string when no token is available.
func load_token() -> String:
	if not FileAccess.file_exists(_path):
		return ""
	return FileAccess.get_file_as_string(_path)


## Replaces the stored token after sign-in or rotation.
func save_token(token: String) -> void:
	var file := FileAccess.open(_path, FileAccess.WRITE)
	if not file or not file.store_string(token):
		push_warning("Could not save the refresh token.")


## Removes the saved token if present.
func clear_token() -> void:
	if FileAccess.file_exists(_path) and DirAccess.remove_absolute(_path) != OK:
		push_warning("Could not remove the refresh token.")
