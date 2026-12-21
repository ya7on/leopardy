shader_type spatial;

uniform vec3 graphite : source_color = vec3(0.14, 0.15, 0.18);
uniform vec3 ivory : source_color = vec3(1.0, 0.98, 0.92);

void fragment() {
	// The top of a CylinderMesh spans half of each UV axis.
	vec2 grid = UV * 8.0;
	vec2 width = fwidth(grid) * (PI * 0.5);
	vec2 stripes = smoothstep(-width, width, sin(PI * grid));
	ALBEDO = mix(graphite, ivory, abs(stripes.x - stripes.y));
}
