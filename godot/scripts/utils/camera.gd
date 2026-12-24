extends Node
## This autoload moves the view between perspective cameras in a viewport.

const TRANSITION_DURATION := 0.5


## The method moves the view to [param target]. Then it makes [param target] the current camera.
func transition_to(target: Camera3D) -> void:
	var source := target.get_viewport().get_camera_3d()
	if source == target:
		return
	if source == null:
		target.make_current()
		return

	var camera := Camera3D.new()
	camera.top_level = true
	target.add_child(camera)
	camera.global_transform = source.global_transform
	camera.fov = source.fov
	camera.keep_aspect = source.keep_aspect
	camera.near = source.near
	camera.far = source.far
	camera.cull_mask = source.cull_mask
	camera.environment = source.environment
	camera.attributes = source.attributes
	camera.make_current()

	var tween := camera.create_tween().set_parallel(true)
	tween.set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	tween.tween_property(camera, "global_transform", target.global_transform, TRANSITION_DURATION)
	tween.tween_property(camera, "fov", target.fov, TRANSITION_DURATION)
	await tween.finished
	target.make_current()
	camera.queue_free()
