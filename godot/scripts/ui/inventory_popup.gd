class_name InventoryPopup
extends ColorRect
## Keeps the inventory and confirmation panels centered when scaled.


func _on_resized() -> void:
	for frame: Control in [$Frame, $Confirm/Frame]:
		frame.pivot_offset = frame.size / 2.0
		var available := size / (frame.size + Vector2(32, 88))
		frame.scale = Vector2.ONE * minf(1.0, minf(available.x, available.y))
