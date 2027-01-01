// The wobble of the old console. It could only put the corner of a thing on a whole dot, so what stood still seemed to shiver as you
// went past. Here the corners of buildings, props and trees go to the nearest of a grid of places on the screen, and nothing else does: not the
// snow, which would open at the seams, nor anything you ride on or in, nor whoever is riding. Shadows, and what you can touch, stay where they are.
import * as THREE from './three.module.min.js';

// step: how far apart the places are, in the picture's own square dots; nothing is ever out by more than half of it either way. block: metres. What is in
// the same block of the world moves as one, so that a wall goes corner by corner but a statue keeps its face and a sign can be read: things had far fewer corners then. Past
// `by` metres the blocks are twice as big, and again at twice that, so they always look about as big. from, to: metres, where it begins to fade and where
// it is gone. near: and where it comes in. rate: how many times a second a place is picked. The old games were slow as well, and it matters as much as the
// size: picked sixty times a second at full speed, things are everywhere at once, and that is a blur and not a wobble
export const WOBBLE = { step: 6, block: 7.2, by: 30, from: 160, to: 900, near: [.6, 2.4], rate: 15 };

// shared by everything that wobbles. x, y: how many places there are from the middle of the screen to the edge, or 0, and then nothing moves. WOBM: where
// the camera was when they were last picked
export const WOB = { value: new THREE.Vector4(0, 0, 0, 0) }, WOBM = { value: new THREE.Matrix4() }, FIRM = { value: new THREE.Vector4(0, 0, 0, 0) }; // FIRM: for what must keep still
// view: from the world to the screen, without the shift each frame is given to smooth the edges (post.js), or things would shiver when nobody is moving.
// off: how far the world has been shifted. now: seconds
export function pick(view, off, now, fresh) {
  const p = pick.at ||= { t: -1e9, x: 0, y: 0, z: 0 }; if (!fresh && now >= p.t && now - p.t < 1 / WOBBLE.rate - .004 && p.x === off.x && p.y === off.y && p.z === off.z) return;
  p.t = now; p.x = off.x; p.y = off.y; p.z = off.z; WOBM.value.copy(view);
}
export const places = (w, h, dots) => [w / dots / 2 / WOBBLE.step, h / dots / 2 / WOBBLE.step]; // of a picture w by h with dots that wide

const f = v => v.toFixed(3);
// where a point in the world is on the screen. n: which way the surface faces there, at any length. The point slides along its own surface and not off it,
// so a sign stays in front of the wall it is on, and a floor stays as high as it was
export const wobble = /* glsl */`uniform vec4 uWob; uniform mat4 uWobM;
vec4 wob(vec3 w, vec3 n) {
  vec4 e = viewMatrix * vec4(w, 1.), c = projectionMatrix * e; if (uWob.x <= 0. || c.w < ${f(WOBBLE.near[0])} || c.w > ${f(WOBBLE.to)}) return c;
  float z = ${f(WOBBLE.block)} * exp2(floor(log2(max(c.w / ${f(WOBBLE.by)}, 1.))));
  vec4 m = uWobM * vec4((floor(w / z + vec3(.460648, .231481, .696759)) + vec3(.039352, .268519, -.196759)) * z, 1.); // the middle of its block. Walls stand on round numbers, and the sides of the blocks don't, whatever their size
  vec2 s = m.xy / max(m.w, .3), d = (floor(s * uWob.xy + .5) / uWob.xy - s) * smoothstep(${f(WOBBLE.near[0])}, ${f(WOBBLE.near[1])}, c.w) * (1. - smoothstep(${f(WOBBLE.from)}, ${f(WOBBLE.to)}, c.w));
  vec3 N = mat3(viewMatrix) * n; float a = dot(N, e.xyz) / c.w, b = dot(N.xy, d / vec2(projectionMatrix[0][0], projectionMatrix[1][1]));
  c.xy += d * c.w; c.z += projectionMatrix[3][2] * clamp(a * b / max(a * a, 1e-12), -.8, .3); return c; // all but edge on, it would slide for miles. Held back sooner than this, signs sink into the walls they are on
}
`;
