extends Panel
## The overlay shows a spinner during load operations.

var _angle := 0.0


func _input(event: InputEvent) -> void:
	if not is_visible_in_tree():
		return
	if event is InputEventKey or event is InputEventJoypadButton or event is InputEventJoypadMotion:
		get_viewport().set_input_as_handled()


func _process(delta: float) -> void:
	if visible:
		_angle = fmod(_angle + TAU * delta, TAU)
		queue_redraw()


func _draw() -> void:
	var center := size / 2.0
	var color := get_theme_color("font_color", "Label")
	draw_arc(center, 24.0, _angle, _angle + TAU * 0.35, 32, color, 6.0, true)
