/**
 * Shaders of the 3D bench. `real` switches between ink on paper and lit materials,
 * so both looks share every triangle.
 */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 cam; uniform vec3 eye, right, pos; uniform vec2 spin, view; uniform float zoom, k, pen; uniform int real, plain;
float rnd(float s, float i) { return fract(sin(s * 12.9898 + i * 78.233) * 43758.5453) * 2. - 1.; }
vec2 whirl(vec2 p) { return vec2(p.x * spin.x - p.y * spin.y, p.x * spin.y + p.y * spin.x); }
vec3 put(vec3 p) { p.xy = whirl(p.xy); p += pos; return vec3(p.x, -p.y, p.z); }
vec3 aim(vec3 n) { n.xy = whirl(n.xy); return vec3(n.x, -n.y, n.z); }
`;
export const FACE_VS = `${HEAD}
layout(location=0) in vec3 at; layout(location=1) in vec4 nor; layout(location=2) in vec2 uv; layout(location=3) in uvec2 kind; layout(location=4) in float bias;
out vec3 N; out vec2 q; out vec2 plan; flat out ivec3 what;
void main() {
  N = aim(nor.xyz); q = uv; plan = at.xy; what = ivec3(kind.x, kind.y & 255u, kind.y >> 8);
  gl_Position = cam * vec4(put(at) + eye * bias, 1.);
}`;
/** Everything again, flat on the floor in one colour. */
export const CAST_VS = `${HEAD}
layout(location=0) in vec3 at; uniform float flatZ; uniform vec2 sun;
void main() { vec3 p = put(at); float up = p.z - flatZ; gl_Position = cam * vec4(p.x + sun.x * up, p.y - sun.y * up, flatZ, 1.); }`;
export const CAST_FS = `#version 300 es
precision highp float; uniform vec4 shadow; out vec4 o; void main() { o = shadow; }`;
export const FACE_FS = `${HEAD}
in vec3 N; in vec2 q; in vec2 plan; flat in ivec3 what;
uniform sampler2D pal; uniform float fade; uniform vec4 tint; uniform ivec4 metal;
out vec4 o;
vec3 pick(int i) { return texelFetch(pal, ivec2(i, 0), 0).rgb; }
/** Bands of light and dark, as in a photo studio. */
vec3 studio(vec3 r) {
  float b = smoothstep(-.1, .55, r.z) * .75 + .2;
  b += .55 * smoothstep(.12, 0., abs(r.z - .42 - .18 * r.x)) + .25 * smoothstep(.1, 0., abs(r.x * .8 + r.y * .3 - .35));
  return vec3(b);
}
vec3 lit(vec3 n) {
  vec3 a = pow(pick(what.x), vec3(2.2));
  bool shaded = what.y == 0;
  if (!shaded && abs(n.z) > .5) n = vec3(0., 0., sign(n.z));
  if (dot(n, eye) < 0.) n = -n;
  int m = shaded ? what.x / 5 * 5 : -1;
  vec3 L = normalize(vec3(-.45, .5, 1.05)), L2 = normalize(vec3(.8, -.5, .35)), H = normalize(L + eye);
  float d = max(dot(n, L), 0.), f = max(dot(n, L2), 0.), sp = pow(max(dot(n, H), 0.), 48.), rim = pow(1. - max(dot(n, eye), 0.), 3.);
  vec3 c;
  if (what.x < 90 && (m == metal.x || m == metal.y || m == metal.z || m == metal.w)) c = a * (studio(reflect(-eye, n)) * 1.25 + .12) + vec3(.35) * sp;
  else c = a * (mix(vec3(.17, .16, .16), vec3(.37, .41, .47), n.z * .5 + .5) + vec3(.97, .93, .87) * d + vec3(.22, .26, .34) * f) + vec3(.22) * sp * (shaded ? 1. : .3) + a * rim * .22;
  if (what.y == 2) c += vec3(.05, .07, .08) * pow(max(dot(reflect(-eye, n), L), 0.), 6.);
  return pow(c / (c * .28 + .86), vec3(1. / 2.2));
}
vec3 inked(vec3 n) {
  if (what.y != 0) {
    vec3 c = pick(what.x);
    if (what.y == 2) {
      vec2 g = plan / 1.125, h = abs(fract(g) - .5);
      float t = step(.5, fract(g.x * .5)) == step(.5, fract(g.y * .5)) ? h.x : h.y;
      c = mix(c, vec3(1.), (1. - smoothstep(0., fwidth(g.x) * 1.2 + .06, abs(t - .25))) * .045);
    }
    return c;
  }
  float side = dot(n, right), s = smoothstep(-.42, .42, side), wall = 1. - smoothstep(.3, .85, abs(n.z));
  vec3 dark = pick(what.x + 2), c = mix(pick(what.x + 1), dark, s);
  c = mix(c, pick(what.x), smoothstep(.3, .85, n.z));
  c = mix(c, dark * .8, smoothstep(.3, .85, -n.z));
  float tall = float(what.z) * .25;
  if (plain == 0 && tall > 0. && wall > .02 && tall * zoom > 9.) {
    // The pen keeps its spacing on paper, so strokes double or halve as the drawing grows.
    float gap = .62 / clamp(exp2(floor(log2(zoom * .62 / 5.4) + .5)), .0625, 8.);
    float x = q.x / gap, i = floor(x), wide = fwidth(x);
    float line = abs(fract(x) - .5 - rnd(i, 3.) * .16 * k);
    float stroke = 1. - smoothstep(wide * .45, wide * 1.15, line);
    float len = mix(.28, .82, s) * (.72 + .28 * abs(rnd(i, 9.)));
    stroke *= step(mod(i, 2.) * .55, s) * step(1. - len, q.y) * step(q.y, .97) * (1. - smoothstep(.3, .6, wide));
    c = mix(c, pick(what.x + 4), stroke * .72 * wall);
  }
  return c;
}
void main() {
  if (fade < 1. && fract(dot(floor(gl_FragCoord.xy), vec2(.5, .5))) > .25) discard;
  vec3 n = normalize(N);
  vec3 c = real == 1 ? lit(n) : inked(n);
  o = vec4(mix(c, tint.rgb, tint.a), 1.);
}`;
export const EDGE_VS = `${HEAD}
layout(location=0) in vec2 c; layout(location=1) in vec3 A; layout(location=2) in vec3 B; layout(location=3) in vec4 n1; layout(location=4) in vec4 n2;
layout(location=5) in uvec2 ink; layout(location=6) in uvec4 how; layout(location=7) in float bias;
uniform sampler2D pal; uniform vec4 mark; uniform float fade;
/** Canvas pixels per CSS pixel when the stroke has to smooth its own sides, or 0 when the graphics chip does it. */
uniform float fine;
flat out vec4 col; out float side; flat out float rim;
void main() {
  vec3 p = aim(n1.xyz), r = aim(n2.xyz);
  bool near = dot(p, eye) > .004, far = dot(r, eye) > .004;
  uint f = how.z; float seed = float(how.w), w = float(how.x) / 16.; uint paint = ink.x;
  bool always = (f & 1u) != 0u, show = true, outline = !always && near != far;
  if (!always) {
    if (near && far) { w = float(how.y) / 16.; paint = ink.y; show = (f & 2u) == 0u && w > 0. && plain < 2; }
    else if (!near && !far) show = false;
  }
  bool body = (f & 8u) != 0u;
  if (real == 1 && !always && !(outline && mark.a > 0.)) show = false;
  side = 0.; rim = 9.;
  if (!show) { gl_Position = vec4(2., 2., 2., 1.); col = vec4(0.); return; }
  if (outline && mark.a > 0.) w = max(w, 1.5) * (1. + .9 * mark.a);
  vec3 up = eye * bias;
  vec4 a4 = cam * vec4(put(A) + up, 1.), b4 = cam * vec4(put(B) + up, 1.);
  vec2 a = a4.xy * view * .5, b = b4.xy * view * .5, d = b - a;
  float len = length(d); vec2 dir = len > 1e-3 ? d / len : vec2(1., 0.), no = vec2(-dir.y, dir.x);
  float K = real == 1 || body ? 0. : k;
  float over = (f & 4u) != 0u ? min(K * (2.2 + rnd(seed, 9.) * 1.6), len * .08) : 0.;
  float width = body ? w * zoom / 8. : w * pen;
  a -= dir * (over + width * .22); b += dir * (over + width * .22);
  float amp = 2.1 * K * min(1., len / 110.), t = c.x, P = 3.14159;
  float off = amp * (rnd(seed, 1.) * sin(P * t) + rnd(seed, 2.) * .8 * sin(2. * P * t) + rnd(seed, 3.) * .5 * sin(3. * P * t));
  float reach = width * .5;
  if (fine > 0.) { rim = reach * fine; reach += .75 / fine; side = c.y * reach * fine; }
  vec2 s = mix(a, b, t) + no * (off + c.y * reach);
  gl_Position = vec4(s / (view * .5), mix(a4.z, b4.z, t), 1.);
  vec3 q = texelFetch(pal, ivec2(int(paint), 0), 0).rgb;
  if (outline && mark.a > 0.) q = mix(q, mark.rgb, min(1., mark.a + .4));
  else if (real == 1) q = pow(pow(q, vec3(2.2)) * .8, vec3(1. / 2.2));
  col = vec4(q, fade);
}`;
export const EDGE_FS = `#version 300 es
precision highp float; flat in vec4 col; in float side; flat in float rim; out vec4 o;
void main() { if (col.a < 1. && fract(dot(floor(gl_FragCoord.xy), vec2(.5, .5))) > .25) discard; o = vec4(col.rgb, clamp(rim - abs(side) + .5, 0., 1.)); }`;
export const TEXT_VS = `${HEAD}
layout(location=0) in vec3 at; layout(location=1) in vec4 s; uniform sampler2D pal; uniform vec2 sheet; uniform vec4 tint; out vec2 uv; flat out vec3 col;
void main() { uv = s.xy / sheet; col = mix(texelFetch(pal, ivec2(int(s.z), 0), 0).rgb, tint.rgb, tint.a * .8); gl_Position = cam * vec4(put(at) + eye * (s.w + .02), 1.); }`;
export const TEXT_FS = `#version 300 es
precision highp float; in vec2 uv; flat in vec3 col; uniform sampler2D atlas; uniform float fade; out vec4 o;
void main() { float a = texture(atlas, uv).r * fade; if (a < .02) discard; o = vec4(col, a); }`;
export const FLOOR_VS = `${HEAD}
layout(location=0) in vec2 at; uniform float z; out vec2 q; void main() { q = at; gl_Position = cam * vec4(at.x, -at.y, z, 1.); }`;
export const FLOOR_FS = `${HEAD}
in vec2 q; out vec4 o; uniform vec3 paper, thin, bold; uniform vec2 mid; uniform float wide;
float grid(float s) { vec2 g = q / s, d = abs(fract(g - .5) - .5) / fwidth(g); return 1. - min(min(d.x, d.y), 1.); }
void main() {
  float r = length((q - mid) / wide);
  if (real == 1) { o = vec4(mix(paper, thin, smoothstep(.1, 1.25, r)), 1.); return; }
  float f = 1. - smoothstep(.55, 1., r);
  vec3 c = mix(paper, thin, grid(5.) * .75 * f * smoothstep(1.4, 3.2, zoom));
  o = vec4(mix(c, bold, grid(25.) * .9 * f), 1.);
}`;
/** Light, beads of current, markers: small pictures that always face the viewer. */
export const DOT_VS = `${HEAD}
layout(location=0) in vec2 c; layout(location=1) in vec4 at; layout(location=2) in vec4 rgba; layout(location=3) in vec2 how; out vec2 q; flat out vec4 col; flat out vec2 kind; flat out float px;
void main() { q = c; col = rgba; kind = how; px = max(at.w * zoom, how.y); vec4 p = cam * vec4(vec3(at.x, -at.y, at.z) + eye * (how.x < .5 ? 1. + at.w * .5 : how.x > 2.5 ? at.w + 4. : .6), 1.); p.xy += c * px * 2. / view; gl_Position = p; }`;
export const DOT_FS = `${HEAD}
in vec2 q; flat in vec4 col; flat in vec2 kind; flat in float px; out vec4 o;
void main() {
  float r = length(q), aa = 1.5 / px;
  if (kind.x < .5) {
    float a;
    if (real == 1) a = pow(max(1. - r, 0.), 2.4) * .95 + .7 * smoothstep(.36, .2, r);
    else {
      a = .16 * (1. - smoothstep(.9 - aa, .9, r)) + .3 * (1. - smoothstep(.55 - aa, .55, r)) + .75 * (1. - smoothstep(.3 - aa, .3, r));
      float t = atan(q.y, q.x) / 6.28318 * 10. + .47, ray = abs(fract(t) - .5) * r * 6.28318 / 10., end = mod(floor(t), 2.) < 1. ? .99 : .87;
      a = max(a, (1. - smoothstep(1.3 / px, 1.3 / px + aa, ray)) * step(.6, r) * step(r, end) * step(12., px) * step(3.5, kind.y));
    }
    o = vec4(col.rgb, clamp(a, 0., 1.) * col.a);
  } else if (kind.x < 1.5) o = vec4(col.rgb, col.a * (1. - smoothstep(1. - aa, 1., r)));
  else if (kind.x < 2.5) { float w = max(2.2 / px, .12); o = vec4(col.rgb, col.a * (1. - smoothstep(1. - aa, 1., r)) * smoothstep(1. - w - aa, 1. - w, r)); }
  else if (kind.x < 3.5) {
    // A sooty face with its hair on end and its teeth clenched.
    vec2 p = q / .62; float R = length(p), A = aa / .62, t = atan(p.x, p.y);
    float hair = step(.9, R) * step(R, 1.5) * step(abs(t), 1.25) * (1. - smoothstep(.05, .05 + A * 1.4, abs(fract(t * 2.6 + .5) - .5) / 2.6 * R));
    vec3 c = vec3(.145, .157, .176); float a = max(1. - smoothstep(1. - A, 1., R), hair);
    for (int i = -1; i <= 1; i += 2) { vec2 e = p - vec2(float(i) * .38, .16); c = mix(vec3(1., .99, .96), c, smoothstep(.3 - A, .3, length(e))); c = mix(vec3(.145, .157, .176), c, smoothstep(.12 - A, .12, length(e - vec2(.05, -.04)))); }
    vec2 m = abs(p - vec2(0., -.48)); float bite = step(m.x, .42) * step(m.y, .15);
    float gap = max(step(m.y, .025), 1. - smoothstep(.02, .02 + A, abs(fract(p.x / .21 + .5) - .5) * .21));
    c = mix(c, mix(vec3(1., .99, .96), vec3(.145, .157, .176), gap), bite);
    o = vec4(c, a);
  } else {
    // A star of light that turns into three puffs of smoke.
    float t = col.a, s = min(t * 4., 1.), at = atan(q.y, q.x), tip = mix(.34, .8, abs(fract(at / 6.28318 * 9.) - .5) * 2.) * s, star = (1. - smoothstep(tip - aa * 2., tip, r)) * (1. - smoothstep(.2, .34, t));
    float edge = smoothstep(tip - aa * 6., tip - aa * 4., r), puff = 0., rim = 0.;
    for (int i = -1; i <= 1; i++) { vec2 e = q - vec2(float(i) * .34, -.1 + t * (.9 - .2 * abs(float(i)))); float R = (.16 + .2 * t) * (1. - .2 * abs(float(i))), l = length(e); puff = max(puff, 1. - smoothstep(R - aa, R, l)); rim = max(rim, smoothstep(R - aa * 4., R - aa * 2., l) * step(l, R)); }
    float k = puff * smoothstep(.08, .22, t) * (1. - smoothstep(.55, 1., t)) * .85;
    vec3 c = mix(mix(col.rgb, vec3(.12, .14, .17), edge), mix(vec3(.82, .84, .84), vec3(.35, .38, .42), rim), step(star, k));
    o = vec4(c, max(star, k));
  }
  if (o.a < .01) discard;
}`;
export const SCREEN_VS = `${HEAD}
layout(location=0) in vec2 c; uniform vec3 org, across, down; out vec2 uv; void main() { uv = c; gl_Position = cam * vec4(put(org + across * c.x + down * c.y) + eye * .4, 1.); }`;
export const SCREEN_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D pic; out vec4 o; void main() { o = texture(pic, uv); if (o.a < .02) discard; }`;
