class_name EffectLayer
extends Control
## The board and the controls use the same symbol for each effect.

@export var badge_scene: PackedScene
@export var hint: PanelContainer
@export var title: Label
@export var detail: Label
@export var timer: Timer

var close_up := false

var _followers: Dictionary[String, PawnFollower] = {}
var _markers: Dictionary[String, Button] = {}
var _inspected := ""


## The marker moves with the pawn on the map.
func add_pawn(follower: PawnFollower, row: Button) -> void:
	var id := follower.pawn.player_id
	_followers[id] = follower
	var marker: Button = badge_scene.instantiate()
	add_child(marker)
	_markers[id] = marker
	for badge: Button in [row, marker]:
		connect_badge(badge, id)


## Each button gives the same information about the effect.
func connect_badge(badge: Button, id: String, caption: bool = false) -> void:
	var token := _followers[id].token
	var update := func() -> void: _update_badge(badge, token, caption)
	token.appearance_changed.connect(update)
	update.call()
	badge.mouse_entered.connect(_inspect.bind(id, false))
	badge.pressed.connect(_inspect.bind(id, true))
	badge.mouse_exited.connect(_leave.bind(id))


func _update_badge(badge: Button, token: EffectToken, caption: bool) -> void:
	badge.text = token.caption if caption else token.symbol.text
	var face := badge.get_theme_stylebox("normal") as StyleBoxFlat
	face.bg_color = EffectToken.COLORS[token.category]


func _inspect(id: String, pressed: bool) -> void:
	var token := _followers[id].token
	if not visible or token.kind.is_empty():
		return
	_inspected = id
	title.text = GameState.player_name(id) + "  ·  " + tr(token.caption)
	var current: bool = GameState.game.state.playerId == id
	detail.text = token.description(current)
	hint.anchor_left = 0.34 if close_up else 0.5
	hint.anchor_right = hint.anchor_left
	hint.offset_bottom = -22.0 if close_up else -107.0
	hint.offset_top = hint.offset_bottom
	hint.show()
	timer.stop()
	if pressed:
		timer.start(3.5)


func _leave(id: String) -> void:
	if _inspected == id and timer.is_stopped():
		hint.hide()


func _process(_delta: float) -> void:
	if not is_visible_in_tree():
		return
	var camera := get_viewport().get_camera_3d()
	var placed: Array[Rect2] = []
	for id: String in _markers:
		var follower := _followers[id]
		var marker := _markers[id]
		var token := follower.token
		marker.visible = (
			not token.kind.is_empty()
			and token.visible
			and not camera.is_position_behind(token.global_position)
		)
		if not marker.visible:
			continue
		if close_up:
			token.symbol.rotation.y = camera.global_rotation.y - token.global_rotation.y
			var center := camera.unproject_position(token.global_position)
			var radius := camera.unproject_position(
				token.global_position + camera.global_basis.x * token.scale.x
			)
			marker.size = Vector2(2.0, 1.4) * center.distance_to(radius)
			marker.position = center - marker.size / 2.0
			marker.self_modulate.a = 0.0
			continue
		marker.self_modulate.a = 1.0
		marker.reset_size()
		var point := camera.unproject_position(follower.pawn.global_position)
		var rect := Rect2(point - Vector2(marker.size.x / 2.0, marker.size.y + 18), marker.size)
		for other in placed:
			if rect.intersects(other):
				rect.position.x = other.end.x + 4
		marker.position = rect.position
		placed.append(rect)


func _on_visibility_changed() -> void:
	hint.hide()
	timer.stop()
