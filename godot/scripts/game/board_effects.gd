class_name BoardEffects
extends Node3D
## The board uses these models for the roll, items and coins.

@export var hud: GameHud
@export var golden_die: PackedScene
@export var penalty: PackedScene
@export var redistribution: PackedScene
@export var coin_scene: PackedScene
@export var magnet_scene: PackedScene
@export var die_scene: PackedScene
@export var curse_scene: PackedScene
@export var gift_scene: PackedScene


## The final face gives the die value from the server.
func roll(follower: PawnFollower, value: int, effect: String) -> void:
	var camera := follower.portrait
	await CameraUtils.transition_to(camera)
	if effect:
		await follower.token.dismiss()
	var pivot := Node3D.new()
	add_child(pivot)
	pivot.global_position = follower.pawn.global_position + Vector3.UP * 0.96
	pivot.global_basis = camera.global_basis
	var die: Node3D = (item_scene(effect) if effect else die_scene).instantiate()
	var spinner := Node3D.new()
	pivot.add_child(spinner)
	spinner.add_child(die)
	die.position.y = -0.5
	var faces := [
		Vector3.ZERO,
		Vector3(90, 0, 0),
		Vector3(0, -90, 0),
		Vector3.ZERO,
		Vector3(0, 180, 0),
		Vector3(0, 90, 0),
		Vector3(-90, 0, 0)
	]
	var end: Vector3 = faces[value]
	var tween := create_tween()
	(
		tween
		. tween_property(spinner, "rotation_degrees", end, 0.58)
		. from(end + Vector3(360, 360, 180))
		. set_trans(Tween.TRANS_QUAD)
		. set_ease(Tween.EASE_OUT)
	)
	tween.parallel().tween_property(pivot, "scale", Vector3.ONE * 0.38, 0.24).from(Vector3.ZERO)
	tween.tween_callback(hud.preview.mark.bind(value))
	tween.tween_callback(hud.flash.bind(tr("GAME_ROLLED") % value))
	tween.tween_interval(0.36)
	tween.tween_property(pivot, "scale", Vector3.ZERO, 0.13)
	await tween.finished
	pivot.queue_free()
	follower.count_steps(value)


## The catalog type identifies the model for the item.
func item_scene(kind: String) -> PackedScene:
	return (
		{
			"golden_dice": golden_die,
			"birthday": gift_scene,
			"penalty": penalty,
			"redistribution": redistribution,
			"cursed_dice": curse_scene,
			"magnet": magnet_scene
		}
		. get(kind)
	)


## Only a gift tile supplies an item in a box.
func receive_item(pawn: Pawn, scene: PackedScene, gift: bool) -> void:
	var camera := get_viewport().get_camera_3d()
	var center := pawn.global_position + camera.global_basis.x * 0.75 + Vector3.UP * 0.2
	var box: Gift
	if gift:
		box = gift_scene.instantiate()
		add_child(box)
		box.global_position = center
		box.global_rotation.y = camera.global_rotation.y - 0.35
		box.scale = Vector3.ONE * 0.52
		await box.open()
	var model := _item(pawn, scene)
	var tween := create_tween().set_trans(Tween.TRANS_QUAD)
	tween.tween_property(model, "global_position", center + Vector3.UP * 0.53, 0.22).from(center)
	tween.parallel().tween_property(model, "scale", Vector3.ONE * 0.46, 0.22)
	tween.tween_interval(0.24)
	tween.tween_property(model, "global_position", pawn.global_position + Vector3.UP * 0.4, 0.26)
	tween.parallel().tween_property(model, "scale", Vector3.ZERO, 0.26)
	await tween.finished
	if box:
		box.queue_free()
	model.queue_free()


## The item appears above the pawn before the effect starts.
func use_item(pawn: Pawn, scene: PackedScene) -> void:
	var model := _item(pawn, scene)
	var tween := create_tween()
	tween.tween_property(model, "scale", Vector3.ONE * 0.43, 0.2)
	tween.tween_interval(0.35)
	tween.tween_property(model, "scale", Vector3.ZERO, 0.2)
	await tween.finished
	model.queue_free()


func _item(pawn: Pawn, scene: PackedScene) -> Node3D:
	var model: Node3D = scene.instantiate()
	add_child(model)
	model.global_position = pawn.global_position + Vector3.UP * 0.73
	model.global_rotation.y = get_viewport().get_camera_3d().global_rotation.y - 0.3
	model.scale = Vector3.ZERO
	return model


## A local gain moves to the balance. A loss moves away from the pawn.
func move_coins(pawn: Pawn, previous: int, current: int, local: bool) -> void:
	var camera := get_viewport().get_camera_3d()
	var gained := current > previous
	var count := mini(5, absi(current - previous))
	var tween := create_tween().set_parallel(true)
	var origin := pawn.global_position + Vector3.UP * 0.34
	var wallet := camera.project_position(hud.balance.get_global_rect().get_center(), 1.3)
	for index in count:
		var coin: Node3D = coin_scene.instantiate()
		add_child(coin)
		coin.global_position = origin
		coin.global_basis = camera.global_basis.rotated(camera.global_basis.x, PI / 2)
		var spread := (index - (count - 1) / 2.0) * 0.32
		var high := origin + camera.global_basis.x * spread + Vector3.UP * 0.69
		var end := wallet if gained and local else origin
		if not gained:
			end = pawn.global_position + camera.global_basis.x * spread * 1.7
		var delay := 0.045 * index
		(
			tween
			. tween_property(coin, "global_position", high, 0.25)
			. set_delay(delay)
			. set_trans(Tween.TRANS_QUAD)
			. set_ease(Tween.EASE_OUT)
		)
		(
			tween
			. tween_property(coin, "global_position", end, 0.32)
			. from(high)
			. set_delay(delay + 0.25)
			. set_trans(Tween.TRANS_QUAD)
			. set_ease(Tween.EASE_IN)
		)
		tween.tween_property(coin, "rotation:y", TAU, 0.57).as_relative().set_delay(delay)
		tween.tween_property(coin, "scale", Vector3.ZERO, 0.13).set_delay(delay + 0.44)
		tween.tween_callback(coin.queue_free).set_delay(delay + 0.57)
	await tween.finished
	pawn.set_coins(current)
	if local:
		hud.set_coins(current)
