shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never;

uniform sampler2D cloud_noise : hint_default_black, repeat_enable, filter_linear;

varying vec2 cloud_uv;

void vertex() {
	cloud_uv = VERTEX.xz / 32.0;
}

void fragment() {
	// Drift at slightly different speeds so the cloud edges change shape.
	// Each offset also wraps by whole tiles when Godot resets TIME after an hour.
	float broad = texture(cloud_noise, cloud_uv - TIME * vec2(0.0125, 0.005)).r;
	float detail = texture(cloud_noise, cloud_uv * 1.8 - TIME * vec2(0.02, 0.01)).r;
	float shade = smoothstep(0.5, 0.74, mix(broad, detail, 0.25));
	ALBEDO = vec3(0.05, 0.1, 0.18);
	ALPHA = shade * 0.21;
}
