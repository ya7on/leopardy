class_name ErrorPopup
extends ColorRect
## Reusable, dismissible message. The caller handles recovery.


## Display a localized error over the current screen.
func show_error(message: String) -> void:
	%Message.text = message
	show()
	%Confirm.grab_focus()


func _on_resized() -> void:
	var frame: Control = $Frame
	frame.pivot_offset = frame.size / 2.0
	var available := size / (frame.size + Vector2(32, 88))
	frame.scale = Vector2.ONE * minf(1.0, minf(available.x, available.y))
