shader_type canvas_item;

// Give each spot a stable size, orientation and offset.
vec3 spot_seed(vec2 cell) {
	vec3 p = fract(mod(cell.xyx, 64.0) * vec3(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yzx + 33.33);
	return fract((p.xxy + p.yzz) * p.zyx);
}

float rosette(vec2 grid) {
	vec3 seed = spot_seed(floor(grid));
	vec2 p = fract(grid) - 0.5 + (seed.xy - 0.5) * 0.14;
	float angle = seed.z * TAU;
	p *= mat2(vec2(cos(angle), sin(angle)), vec2(-sin(angle), cos(angle)));
	p.y *= 1.04 + 0.36 * seed.x;
	p += 0.027 * sin(p.yx * 15.0 + seed.xy * TAU);

	// Break the ring into rounded strokes with a lighter center.
	float radius = 0.21 + 0.06 * seed.y;
	vec2 arc = p / max(length(p), 0.001) * 0.24;
	float gap = 0.14 - length(arc - vec2(0.24, 0.0));
	gap = max(gap, 0.19 * seed.x - length(arc + vec2(0.19, 0.15)));
	gap = max(gap, 0.17 * seed.y - length(arc - vec2(-0.08, 0.22)));
	float width = 0.09 + 0.02 * sin(18.0 * p.x + seed.z * TAU);
	float edge = length(vec2(length(p) - radius, max(0.0, gap))) - width;
	float center = 1.0 - smoothstep(radius, radius + 0.02, length(p));
	return max(0.35 * center, 1.0 - smoothstep(-0.009, 0.009, edge));
}

void fragment() {
	vec2 grid = SCREEN_UV / SCREEN_PIXEL_SIZE / 96.0;
	grid *= mat2(vec2(0.96, 0.28), vec2(-0.28, 0.96));
	// Move by whole pattern repeats over Godot's one-hour TIME cycle.
	grid += TIME * vec2(128.0, 64.0) / 3600.0;
	grid += 0.15 * sin(grid.yx * TAU * vec2(11.0, 9.0) / 64.0);
	float pattern = rosette(grid);

	// Scatter smaller solid spots between the rosettes.
	vec3 seed = spot_seed(floor(grid + 0.5));
	vec2 p = fract(grid + 0.5) - 0.5 + (seed.xy - 0.5) * 0.32;
	p.x += p.y * (seed.z - 0.5);
	p.y += 0.025 * sin(17.0 * p.x + seed.x * TAU);
	float dot_edge = length(p * vec2(1.0, 1.35)) - 0.065 - 0.115 * seed.z;
	pattern = max(pattern, 1.0 - smoothstep(-0.009, 0.009, dot_edge));

	vec3 blue = mix(vec3(0.04, 0.61, 1.0), vec3(0.12, 0.055, 0.49),
			smoothstep(0.1, 0.72, length(UV - 0.5)));
	COLOR = vec4(mix(blue, vec3(0.035, 0.035, 0.28), 0.48 * pattern), 1.0);
}
