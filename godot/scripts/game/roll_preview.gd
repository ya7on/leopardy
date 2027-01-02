class_name RollPreview
extends HBoxContainer
## This view shows the end tile for each possible roll.

var _steps: Array[Label] = []
var _last: int


func _ready() -> void:
	for value in 7:
		var step := Label.new()
		step.theme_type_variation = &"Step"
		step.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		step.custom_minimum_size.x = 46
		add_child(step)
		_steps.append(step)
	_steps[0].text = tr("PREVIEW_ROLL") + "\n" + tr("PREVIEW_TILE")


## All rolls that reach the finish use one column.
func display(player: Player, effect: String) -> void:
	var first := 4 if effect == "golden_dice" else 1
	var limit := 3 if effect == "cursed_dice" else 6
	var distance := GameState.board.tiles.size() + 1 - player.position
	_last = clampi(distance, first, limit)
	for value in range(1, 7):
		var step := _steps[value]
		step.theme_type_variation = &"Step"
		step.visible = value >= first and value <= _last
		if not step.visible:
			continue
		if value >= distance:
			var rolls := str(value) if value == limit else "%d–%d" % [value, limit]
			step.text = rolls + "\n" + tr("STATUS_FINISHED")
		else:
			var tile := GameState.board.tiles[player.position + value - 1]
			step.text = str(value) + "\n" + TileView.symbol_for(tile)


## The marked column gives the result from the server.
func mark(value: int) -> void:
	_steps[mini(value, _last)].theme_type_variation = &"Rolled"
