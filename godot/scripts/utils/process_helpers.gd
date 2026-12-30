class_name ProcessHelpers
extends RefCounted
## This class processes fatal errors independently of the UI autoload.


## The function waits for Sentry before it shows the alert.
## When the user closes the alert, the process stops with status 1.
static func fatal(message: String) -> void:
	await Sentry.fatal(message)
	var title := TranslationServer.translate("ERROR_TITLE")
	OS.alert(TranslationServer.translate(message), title)
	var tree := Engine.get_main_loop() as SceneTree
	tree.quit(1)
