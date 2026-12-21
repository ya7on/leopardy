class_name GameScreen
extends Node3D
## Displays the field.


## Shows the field. The selected game ID is currently unused.
func open(_game_id: String) -> void:
	show()


## Hides the field without unloading the scene.
func close() -> void:
	hide()
