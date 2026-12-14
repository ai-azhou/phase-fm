import { Color, MathUtils } from 'three'

export function hologramUniforms() {
  return {
    phaseGhost: { value: 0 }, phaseClock: { value: 0 },
    phaseGhostColor: { value: new Color(0x328dff) }
  }
}

export function setHologram(uniforms, time, amount = 0, color = 0x328dff) {
  uniforms.phaseGhost.value = MathUtils.clamp(amount || 0, 0, 1)
  if (uniforms.phaseGhost.value > 0) {
    uniforms.phaseClock.value = time
    uniforms.phaseGhostColor.value.set(color ?? 0x328dff)
  }
}

// Shared screen-space CRT scan lines and model-space travelling electrical pulses.
export const hologram = /* glsl */`
  uniform float phaseGhost, phaseClock;
  uniform vec3 phaseGhostColor;
  vec3 phaseScan(vec3 rgb, float edge, vec2 p) {
    if (phaseGhost < .001) return rgb;
    float t = phaseClock;
    float stripe = .6 + .4 * sin(gl_FragCoord.y * 1.79 - t * 31.);
    float luma = dot(rgb, vec3(.299, .587, .114));
    float wave = sin(p.x * 33. + t * 7.) * .006 + sin(p.x * 83. - t * 5.) * .003;
    float y = p.y + t * 1.15 + wave;
    float belt = 1. - smoothstep(.001, .066, abs(fract(y) - .5));
    float surge = 1. - smoothstep(.001, .007, abs(fract(y) - .5));
    float v = fract(sin(floor((p.y + t * .4) * 41.) * 19.77 + floor(t * 25.)) * 937.316);
    float current = step(.938, v) * (.5 + .5 * sin(p.x * 42. + t * 18.));
    vec3 glow = mix(phaseGhostColor, vec3(.32, .89, 1.), .31);
    vec3 encoded = mix(rgb * .32, phaseGhostColor * (.28 + luma * 1.48), .80);
    encoded *= .54 + .56 * stripe;
    encoded += glow * (.31 * belt + .72 * surge + .29 * current + edge * (.75 + .55 * stripe));
    encoded += vec3(.48, .91, 1.) * pow(max(0., edge * stripe), 3.) * .26;
    return mix(rgb, encoded, phaseGhost);
  }
`
