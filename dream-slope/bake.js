// Photograph each face of each finished length of beam, straight on, so the ones far away can wear the picture.
import * as THREE from './three.module.min.js';
import { cityMaterial, U } from './shaders.js';
import { FACES, VARIANTS, shotOf } from './city.js';
import { fullscreen } from './sky.js';

const N = 256;
// Yields how far along it is, so the page can breathe between pictures.
export function* bakeTowns(renderer, geo, SS = 4, mat = cityMaterial(true), capture) {
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(undefined, mat), cam = new THREE.OrthographicCamera(-40, 40, 40, -40, 0, 170), big = new THREE.WebGLRenderTarget(N * SS, N * SS, { generateMipmaps: false }); mesh.frustumCulled = false; scene.add(mesh); cam.matrixAutoUpdate = false;
  const out = [0, 1].map(() => { const t = new THREE.WebGLArrayRenderTarget(N, N, 6 * VARIANTS * 4, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); t.texture.anisotropy = 8; return t; });
  const shrink = new THREE.ShaderMaterial({ uniforms: { t: { value: big.texture } }, depthTest: false, depthWrite: false, vertexShader: `varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: `uniform sampler2D t; varying vec2 q; void main() { vec4 s = vec4(0.); for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) s += texture2D(t, q + (vec2(i, j) - 1.5) / ${N * SS}.); gl_FragColor = s / 16.; }` });
  const night = U.uNight.value, a = [U.uPicA.value, U.uPicB.value]; U.uPicA.value = U.uPicB.value = null; const all = 6 * VARIANTS * 4 * 2; let left = all;
  for (let pass = 0; pass < 2; pass++) for (let w = 0; w < 3; w++) for (const kind of ['h', 'v']) for (let v = 0; v < VARIANTS; v++) for (let f = 0; f < 4; f++) {
    const F = FACES[kind][f]; mesh.geometry = geo[`${w}${kind}${v}0`]; U.uNight.value = 1; mat.uniforms.uPass.value = pass; mat.uniforms.uFace.value.setFromMatrix4(F);
    cam.matrixWorld.copy(F).multiply(new THREE.Matrix4().makeTranslation(0, 0, 130)); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cam.matrixWorldAutoUpdate = false; cam.position.setFromMatrixPosition(cam.matrixWorld);
    renderer.setRenderTarget(big); renderer.clear(); renderer.render(scene, cam);
    out[pass].texture.generateMipmaps = --left === all / 2 || left === 0; // once per stack, after its last picture
    const layer = shotOf(w, kind, v, f);
    fullscreen(renderer, shrink, out[pass], layer);
    if (capture) capture(pass, layer, N);
    if (left % 4 === 0) yield 1 - left / all;
  }
  U.uNight.value = night; U.uPicA.value = out[0].texture; U.uPicB.value = out[1].texture; big.dispose(); mat.dispose(); renderer.setRenderTarget(null);
}

// The distant views are keyed by district, axis, variant and face, independent of
// the run seed. Load both stacks in parallel with generating the close-up meshes.
export async function loadTowns(url = new URL('./towns.bin', import.meta.url)) {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) return null;
    const raw = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const n = N / 2, depth = 24 * VARIANTS, size = n * n * 2 * depth;
    if (raw.byteLength !== 2 * size) return null;
    return [0, 1].map(i => {
      const packed = new Uint8Array(raw, i * size, size), rgba = new Uint8Array(size * 2);
      for (let j = 0; j < size; j++) {
        rgba[2 * j] = (packed[j] >> 4) * 17;
        rgba[2 * j + 1] = (packed[j] & 15) * 17;
      }
      const texture = new THREE.DataArrayTexture(rgba, n, n, depth);
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
      return texture;
    });
  } catch { return null; } // Offline, interrupted or corrupt download: bake locally.
}
