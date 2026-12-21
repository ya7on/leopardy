extends SceneTree
## Offline checks for the shared loading overlay and error queue.


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var ui := root.get_node("UI")
	var loading: Control = ui.get_node("Loading")
	var popup: Control = ui.get_node("ErrorPopup")
	var message: Label = popup.get_node("%Message")
	var confirm: Button = popup.get_node("%Confirm")
	var opener := Button.new()
	root.add_child(opener)
	opener.grab_focus()

	ui.show_loading()
	ui.show_loading()
	ui.hide_loading()
	if not loading.visible:
		return _fail("The spinner must stay visible while a request is pending")
	ui.hide_loading()
	if loading.visible:
		return _fail("The last completed request must hide the spinner")

	var errors := ["AUTH_INVALID", "GAMES_FAILED", "BOARD_FAILED"]
	for key in errors:
		ui.show_error(key)
	for key in errors:
		if not popup.visible or message.text != key or not confirm.has_focus():
			return _fail("Expected a focused error popup for " + key)
		confirm.pressed.emit()
		await process_frame
	if popup.visible or not opener.has_focus():
		return _fail("Closing the last error must return focus to the opener")
	print("UI passed")
	quit()


func _fail(message: String) -> void:
	push_error(message)
	quit(1)
