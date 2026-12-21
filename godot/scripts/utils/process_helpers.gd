class_name ProcessHelpers
extends RefCounted
## Handles fatal errors independently of the UI autoload.


## Shows a localized system alert and exits with status 1.
static func fatal(message: String) -> void:
	var title := TranslationServer.translate("ERROR_TITLE")
	OS.alert(TranslationServer.translate(message), title)
	var tree := Engine.get_main_loop() as SceneTree
	tree.quit(1)
