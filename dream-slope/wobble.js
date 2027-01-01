// The wobble of the old console, kept small. It could only put the corner of a thing on a whole dot, so what stood still seemed to shiver as you
// went past. Here the corners of buildings, props and trees go to the nearest of a grid of places on the screen, and nothing else does: not the
// snow, which would open at the seams, nor anything you ride on or in, nor whoever is riding. Shadows, and what you can touch, stay where they are.
import * as THREE from './three.module.min.js';

// step: how far apart the places are, in the picture's own square dots; nothing is ever out by more than half of it either way. block: metres. What is in
// the same block of the world moves as one, so that a wall goes corner by corner but a statue keeps its face: things had far fewer corners then. Past
// `by` metres the blocks are twice as big, and again at twice that, so they always look about as big. from, to: metres, where it begins to fade and where
// it is gone. near: and where it comes in
export const WOBBLE = { step: 1.5, block: 2.4, by: 40, from: 160, to: 900, near: [.6, 2.4] };

// shared by everything that wobbles. x, y: how many places there are from the middle of the screen to the edge, or 0, and then nothing moves. z, w: the
// shift each frame is given to smooth the edges (post.js), which is taken off first, or things would shiver when nobody is moving
export const WOB = { value: new THREE.Vector4(0, 0, 0, 0) }, FIRM = { value: new THREE.Vector4(0, 0, 0, 0) }; // FIRM: for what must keep still
export const places = (w, h, dots) => [w / dots / 2 / WOBBLE.step, h / dots / 2 / WOBBLE.step]; // of a picture w by h with dots that wide

const f = v => v.toFixed(3);
// where a point in the world is on the screen. n: which way the surface faces there, at any length. The point slides along its own surface and not off it,
// so a sign stays in front of the wall it is on, and a floor stays as high as it was
export const wobble = /* glsl */`uniform vec4 uWob;
vec4 wob(vec3 w, vec3 n) {
  vec4 e = viewMatrix * vec4(w, 1.), c = projectionMatrix * e; if (uWob.x <= 0. || c.w < ${f(WOBBLE.near[0])} || c.w > ${f(WOBBLE.to)}) return c;
  float z = ${f(WOBBLE.block)} * exp2(floor(log2(max(c.w / ${f(WOBBLE.by)}, 1.))));
  vec4 m = projectionMatrix * viewMatrix * vec4((floor(w / z + vec3(.131944, .277778, .423611)) + vec3(.368056, .222222, .076389)) * z, 1.); // the middle of its block. Walls stand on round numbers, and the sides of the blocks don't, whatever their size
  vec2 s = m.xy / max(m.w, .3) + uWob.zw, d = (floor(s * uWob.xy + .5) / uWob.xy - s) * smoothstep(${f(WOBBLE.near[0])}, ${f(WOBBLE.near[1])}, c.w) * (1. - smoothstep(${f(WOBBLE.from)}, ${f(WOBBLE.to)}, c.w));
  vec3 N = mat3(viewMatrix) * n; float a = dot(N, e.xyz) / c.w, b = dot(N.xy, d / vec2(projectionMatrix[0][0], projectionMatrix[1][1]));
  c.xy += d * c.w; c.z += projectionMatrix[3][2] * (abs(b) < abs(a) * .03 ? b / a : sign(a) * sign(b) * .03); return c; // all but edge on, it would slide for miles
}
`;
