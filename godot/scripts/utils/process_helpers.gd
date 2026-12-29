class_name ProcessHelpers
extends RefCounted
## This class processes fatal errors independently of the UI autoload.


## After the alert, the function waits for the error report. Then the process stops with status 1.
static func fatal(message: String) -> void:
	var title := TranslationServer.translate("ERROR_TITLE")
	OS.alert(TranslationServer.translate(message), title)
	await Sentry.fatal(message)
	var tree := Engine.get_main_loop() as SceneTree
	tree.quit(1)
