class_name BoardTooltip
extends PanelContainer
## Shows a localized label and optional tile description beside the cursor.

const CURSOR_GAP := 16.0
const EDGE_MARGIN := 8.0
const TEXT_WIDTH := 280.0

@onready var _title: Label = $Content/Title
@onready var _description: Label = $Content/Description


func _ready() -> void:
	# The game card normally reserves space for its play button.
	var card: StyleBox = get_theme_stylebox("normal", "GameCard").duplicate()
	card.content_margin_right = card.content_margin_left
	add_theme_stylebox_override("panel", card)


## Switches to the hovered object and keeps the card inside the window.
func show_at(title_key: String, cursor: Vector2, with_description: bool = false) -> void:
	var bounds := get_viewport_rect().grow(-EDGE_MARGIN)
	if _title.text != title_key:
		_title.text = title_key
		_description.visible = with_description
		_description.text = title_key + "_DESCRIPTION" if with_description else ""

	var padding := get_theme_stylebox("panel").get_minimum_size().x
	_description.custom_minimum_size.x = minf(TEXT_WIDTH, bounds.size.x - padding)
	show()
	reset_size()
	var target := cursor + Vector2.ONE * CURSOR_GAP
	if target.x + size.x > bounds.end.x:
		target.x = cursor.x - size.x - CURSOR_GAP
	if target.y + size.y > bounds.end.y:
		target.y = cursor.y - size.y - CURSOR_GAP
	position = target.clamp(bounds.position, bounds.end - size)
