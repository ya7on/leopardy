extends ColorRect
## Draws a rotating gold arc over a dimmed screen.

var _angle := 0.0


func _process(delta: float) -> void:
	if visible:
		_angle = fmod(_angle + TAU * delta, TAU)
		queue_redraw()


func _draw() -> void:
	var center := size / 2.0
	draw_arc(center, 24.0, 0.0, TAU, 64, Color(1, 1, 1, 0.25), 6.0, true)
	draw_arc(center, 24.0, _angle, _angle + TAU * 0.35, 32, Color("ffca19"), 6.0, true)
