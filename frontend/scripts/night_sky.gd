class_name NightSky
extends TextureRect
## Draws a fixed pattern of stars and pixel hills behind the title.


func _draw() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 42
	for i in range(int(size.x * size.y / 1250.0)):
		var point := Vector2(rng.randf() * size.x, rng.randf() * size.y).floor()
		if absf(point.x - size.x / 2) < 140 and absf(point.y - size.y / 2) < 112:
			continue
		if i % 11 == 0:
			draw_rect(Rect2(point - Vector2(2, 0), Vector2(5, 1)), Color("#d7b4e3"))
			draw_rect(Rect2(point - Vector2(0, 2), Vector2(1, 5)), Color("#d7b4e3"))
		else:
			draw_rect(Rect2(point, Vector2.ONE), Color(1, 0.9, 1, rng.randf_range(0.2, 0.7)))

	_draw_ridge(45, 0.0, Color("#39265e"))
	_draw_ridge(30, 2.4, Color("#271b48"))
	_draw_ridge(15, 4.0, Color("#19132f"))


func _draw_ridge(base: float, phase: float, color: Color) -> void:
	for x in range(0, ceili(size.x), 4):
		var height := base + 9 * sin(x * 0.03 + phase) + 4 * sin(x * 0.08 + phase)
		height = snappedf(height, 4)
		draw_rect(Rect2(x, size.y - height, 4, height), color)
