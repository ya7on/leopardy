shader_type spatial;
render_mode cull_disabled, world_vertex_coords;

uniform float strength : hint_range(0.0, 2.0) = 1.0;
uniform float speed : hint_range(0.0, 2.0) = 1.0;
uniform float direction_degrees : hint_range(-180.0, 180.0) = 20.0;

vec3 bend(vec3 v, vec3 axis, float s, float c) {
	return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
}

void vertex() {
	// Each plant shares a local pivot and flexibility. Vertex alpha pins the roots.
	vec3 root = (MODEL_MATRIX * vec4(CUSTOM0.xyz, 1.0)).xyz;
	float flexibility = CUSTOM0.w;
	float direction = radians(direction_degrees);
	vec2 wind = vec2(cos(direction), sin(direction));

	// A common gust travels across the field. Short stems respond faster than trees.
	float wave = TIME * speed - dot(root.xz, wind) / 3.0;
	float gust = smoothstep(0.1, 1.0, sin(TAU * 0.1 * wave));
	float sway = sin(TAU * 0.33 * wave + root.z);
	float flutter = sin(TAU * 0.82 * wave + dot(root.xz, vec2(2.1, 4.3)));
	float breeze = 0.16 + 0.26 * sway + 0.58 * gust + 0.18 * flexibility * flutter;
	float angle = breeze * strength * COLOR.a * mix(0.055, 0.48, flexibility);

	vec3 axis = vec3(wind.y, 0.0, -wind.x);
	float s = sin(angle);
	float c = cos(angle);
	VERTEX = root + bend(VERTEX - root, axis, s, c);
	NORMAL = bend(NORMAL, axis, s, c);
}

void fragment() {
	ALBEDO = COLOR.rgb;
	ROUGHNESS = 1.0;
	SPECULAR = 0.05;
}
