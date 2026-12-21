shader_type spatial;

uniform float bevel = 0.1;
uniform int top_value = 3;
uniform vec3 ivory : source_color = vec3(1.0, 0.965, 0.87);
uniform vec3 ink : source_color = vec3(0.21, 0.105, 0.06);

varying flat int value;
varying vec2 face;

void vertex() {
	// Project the subdivided box onto a smaller box with a rounded shell.
	vec3 core = clamp(VERTEX, vec3(bevel - 0.5), vec3(0.5 - bevel));
	if (abs(NORMAL.y) > 0.5) {
		face = VERTEX.xz;
		value = NORMAL.y > 0.0 ? top_value : 3;
	} else if (abs(NORMAL.x) > 0.5) {
		face = VERTEX.zy;
		value = NORMAL.x > 0.0 ? 2 : 1;
	} else {
		face = VERTEX.xy;
		value = NORMAL.z > 0.0 ? 2 : 1;
	}
	NORMAL = normalize(VERTEX - core);
	VERTEX = core + bevel * NORMAL;
}

void fragment() {
	float d = 1.0;
	if (value <= 6) {
		if (value % 2 == 1) {
			d = length(face);
		}
		if (value == 2 || value == 3) {
			d = min(d, min(length(face - vec2(0.235)), length(face + vec2(0.235))));
		}
		if (value >= 4) {
			d = min(d, length(abs(face) - vec2(0.235)));
		}
		if (value == 6) {
			d = min(d, length(abs(face) - vec2(0.235, 0.0)));
		}
	}
	float radius = value == 1 ? 0.124 : 0.09;
	float width = max(fwidth(d) * 0.65, 0.001);
	ALBEDO = mix(ink, ivory, smoothstep(radius - width, radius + width, d));
	ROUGHNESS = 0.42;
	SPECULAR = 0.28;
}
