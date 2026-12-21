shader_type canvas_item;

void fragment() {
	// Only shade the untextured style box, leaving font glyphs untouched.
	if (TEXTURE_PIXEL_SIZE == vec2(1.0)) {
		float shine = 1.0 - smoothstep(0.0, 0.53, UV.y);
		float stripe = 1.0 - smoothstep(0.43, 0.46, UV.y);
		vec2 spot = UV - vec2(0.095, 0.17);
		spot.y += 0.85 * spot.x;
		float glint = 1.0 - smoothstep(0.6, 1.0, length(spot * vec2(21.0, 17.0)));
		COLOR.rgb = mix(COLOR.rgb, vec3(1.0), 0.35 * shine + 0.11 * stripe + 0.55 * glint);
	}
}
