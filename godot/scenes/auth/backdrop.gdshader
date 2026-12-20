shader_type canvas_item;

void fragment() {
	vec2 p = UV - 0.5;
	float radius = length(p);
	float rays = smoothstep(-0.15, 0.15, cos(16.0 * atan(p.y, p.x + 0.00001)));
	vec3 sky = mix(vec3(0.04, 0.61, 1.0), vec3(0.12, 0.055, 0.49), smoothstep(0.1, 0.72, radius));
	sky += vec3(0.02, 0.045, 0.08) * rays * (1.0 - radius);

	// Place one four-point sparkle in each cell of the backdrop.
	vec2 grid = SCREEN_UV / SCREEN_PIXEL_SIZE / 108.0;
	vec2 seed = fract(sin(floor(grid) * mat2(vec2(12.7, 78.2), vec2(71.3, 34.5))) * 437.58);
	vec2 d = sqrt(abs(fract(grid) - 0.2 - 0.6 * seed));
	float sparkle = 1.0 - smoothstep(0.08, 0.35, d.x + d.y);
	COLOR = vec4(sky + sparkle * (0.2 + 0.55 * seed.x), 1.0);
}
