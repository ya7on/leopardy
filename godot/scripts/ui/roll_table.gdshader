shader_type canvas_item;

void fragment() {
	vec2 offset = (UV - vec2(0.5)) * vec2(2.0, 1.6);
	float radius = length(offset);
	vec3 felt = mix(vec3(0.30, 0.71, 0.57), vec3(0.04, 0.33, 0.29), smoothstep(0.0, 0.75, radius));
	float coverage = 1.0 - smoothstep(0.46, 1.0, radius);
	COLOR *= mix(vec4(0.025, 0.06, 0.2, 0.5), vec4(felt, 1.0), coverage);
}
