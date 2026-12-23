class_name ProcessHelpers
extends RefCounted
## These functions process fatal errors independently of the UI autoload.


## The function shows a localized system alert. Then the process stops with status 1.
static func fatal(message: String) -> void:
	var title := TranslationServer.translate("ERROR_TITLE")
	OS.alert(TranslationServer.translate(message), title)
	var tree := Engine.get_main_loop() as SceneTree
	tree.quit(1)
