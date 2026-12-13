---
name: three-cc0-model-pipeline
description: Use when finding, licensing, compressing, loading (GLTFLoader with Meshopt/Draco/KTX2 from a CDN, no build step), restyling, instancing and crediting free CC0 glTF models and textures in a three.js r186 kids' game that must run 50+ fps on iPad Safari.
---
# CC0 model pipeline (three.js r186, static hosting)

Use CC0 models for trees, rocks, animals, boats and props; keep hero characters as own sculpts so the style stays unified. Every asset must be small, restyled to the scene palette, instanced when repeated, credited, and have a fallback.

## 1. Sources and licenses (record each one)
| Source | License | Notes |
|---|---|---|
| Poly Haven (polyhaven.com) | CC0 for all HDRIs, textures, models | API: `https://api.polyhaven.com/assets?t=models` lists `polycount`, `max_resolution`; `/files/<id>` lists glTF/FBX/blend per 1k/2k/4k |
| ambientCG (ambientcg.com) | CC0 | textures/materials; JSON API `https://ambientcg.com/api/v2/full_json?type=Material&q=grass`; suggested credit text on docs.ambientcg.com/license |
| Kenney (kenney.nl/assets) | CC0 (Kenney FAQ: attribution not required) | low-poly kits, GLB included; palette-texture style |
| Quaternius (quaternius.com) | EACH PACK is CC0 OR "QAL" (no direct reselling, otherwise free; no attribution required) | read the license file in each pack; prefer CC0; record which |
| Smithsonian Open Access 3D, three.js examples | CC0 only for objects flagged CC0 | check the per-object rights line |
- Vendor files into the repo (`assets/models/`); never hotlink from a third-party site. Keep original zip's license file next to the asset.
- Add a row to `CREDITS.md` and an in-game credits entry: name, author, source URL, license, date fetched, and what you changed. CC0 does not require credit; give it anyway (ambientCG and Kenney ask politely).
- Reject: unknown-license "free" sites, models with brand/character likenesses, anything with non-CC0 textures baked in. Never copy another game's characters/cars/courses.

## 2. Budgets for iPad (heuristics; verify with `renderer.info`)
| Item | Limit |
|---|---|
| Tree/bush near / far LOD | <= 600 / <= 150 triangles |
| Rock, flower, small prop | <= 300 triangles |
| Medium prop (boat, cart, hut) | <= 1.5k triangles, <= 3 draws after merge |
| Hero prop | <= 5k triangles, <= 10 draws |
| Outdoor visible triangles | ~300-500k total, draws <= 300-400 |
| Textures | 512 default, 1024 hero, shared atlas/palette; 2048+ never for props |
| Download per kingdom | ~2 MB GLB + textures (lazy-load per area) |
GPU texture memory = width x height x 4 x 1.33 bytes (mips): 512 = 1.4 MB, 1024 = 5.6 MB, 2048 = 22 MB, 4096 = 90 MB. The JPEG/PNG size does not matter; decoded size does (Don McCurdy, web texture formats). Keep the whole scene's textures under ~64-100 MB. iPad Safari kills memory-heavy tabs without a `webglcontextlost` warning (WebKit bug 300782), so stay lean and dispose when leaving areas. iOS reports `MAX_TEXTURE_SIZE` >= 8192 (100%) / 16384 (96%) per web3dsurvey, so size limits are about memory, not capability.

## 3. gltf-transform recipe (offline, in a scratch folder; never in the game repo's runtime)
Install `npm i -g @gltf-transform/cli`. Inspect first: `gltf-transform inspect in.glb` shows triangles, draws, texture sizes, and what dominates.
```bash
gltf-transform dedup in.glb a.glb                      # drop duplicate accessors/textures/materials
gltf-transform weld a.glb b.glb                        # merge identical vertices (required before simplify)
gltf-transform simplify b.glb c.glb --ratio 0.5 --error 0.001   # meshoptimizer; only for dense scans, skip for already low-poly
gltf-transform resize c.glb d.glb --width 512 --height 512      # cap texture dimensions
gltf-transform meshopt d.glb e.glb --level medium     # EXT_meshopt_compression (decoder is 29 KB)
# one-shot alternative (low-poly safe: simplify OFF):
gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 512 --simplify false
# GPU-compressed textures for big texture sets (needs the toktx binary from KTX-Software on PATH):
gltf-transform uastc d.glb f.glb --slots "normalTexture" --level 2 --zstd 18
gltf-transform etc1s f.glb g.glb --slots "baseColorTexture" --quality 128 # --slots is a glob; rerun per slot
# many repeats / many materials:
gltf-transform instance in.glb out.glb --min 5         # EXT_mesh_gpu_instancing (run dedup first)
gltf-transform palette a.glb b.glb && gltf-transform flatten b.glb c.glb && gltf-transform join c.glb d.glb   # fewer draws
```
- `optimize` defaults: simplify ON, compress meshopt, texture-compress auto, texture-size 2048 - those defaults can wreck hand-made low-poly art and keep 2048 maps; always pass explicit flags.
- ETC1S = small files, good for color maps; UASTC = higher quality for normal maps (Don McCurdy). KTX2 cuts VRAM 4-8x and avoids main-thread decode stalls; WebP/PNG are decoded to full RGBA on the CPU then uploaded. For tiny palette/atlas textures (<=512) plain PNG/WebP is fine and simpler.
- `join` can increase vertex count for heavily reused meshes; use `instance` or runtime InstancedMesh for repeats. `gltfpack` (meshoptimizer.org/gltf) is an alternative one-binary tool (`-c` meshopt, `-tc` KTX2, `-tw` WebP, `-si` simplify).
- Validate: `gltf-transform validate out.glb` (Khronos validator rules); open in a three.js scene before committing.

## 4. Loading from a CDN, no build step
```html
<script type="importmap">{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.186.0/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.186.0/examples/jsm/" } }<\/script>
```
```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.186.0/examples/jsm/libs/';        // or vendor these folders into the repo
const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);               // prefer Meshopt: 29 KB decoder
gltfLoader.setKTX2Loader(new KTX2Loader().setTranscoderPath(CDN + 'basis/').detectSupport(renderer)); // call AFTER renderer exists
gltfLoader.setDRACOLoader(new DRACOLoader().setDecoderPath(CDN + 'draco/gltf/'));    // only if some file uses Draco; one shared instance
```
- jsDelivr serves r186 libs (verified): `basis_transcoder.wasm` ~527 KB, `draco_decoder.wasm` ~192 KB, `meshopt_decoder.module.js` ~29 KB. Choose ONE geometry codec per project (Meshopt) and add KTX2 only if you ship big textures; every decoder is download + wasm compile time (a known iOS memory-spike source).
- Pin the three.js version in the importmap and the CDN libs to the same version. For offline/classroom reliability copy the libs into `vendor/` and point the paths there.
- GLTFLoader natively supports `KHR_texture_basisu`, `KHR_mesh_quantization`, `EXT_meshopt_compression`, `EXT_texture_webp`, `EXT_mesh_gpu_instancing`, `KHR_materials_unlit`.
- Do not ship models using `KHR_materials_transmission/volume/clearcoat`: transmission renders the scene again.

## 5. Load, normalize, restyle
```js
const cache = new Map();
export function loadModel(url, timeoutMs = 10000) {                      // returns a promise that NEVER rejects: resolves {scene} or a fallback
  if (!cache.has(url)) cache.set(url, Promise.race([gltfLoader.loadAsync(url), new Promise((_, r) => setTimeout(() => r(new Error('timeout')), timeoutMs))])
    .catch((e) => { console.warn('model failed', url, e); return { scene: fallbackProp(url) }; }));       // fallbackProp = merged primitive stand-in
  return cache.get(url);
}
function normalize(root, targetHeight) {                                  // pivot at base-center, uniform scale to meters
  const b = new THREE.Box3().setFromObject(root), s = targetHeight / (b.max.y - b.min.y), c = b.getCenter(new THREE.Vector3());
  root.scale.setScalar(s); root.position.set(-c.x * s, -b.min.y * s, -c.z * s); const g = new THREE.Group(); g.add(root); return g; }
function restyle(root, { tint, castShadow = false } = {}) {
  root.traverse((o) => { if (!o.isMesh) return; const m = o.material;
    const lit = new THREE.MeshLambertMaterial({ map: m.map || null, color: m.color, vertexColors: !!o.geometry.attributes.color, alphaTest: m.alphaTest, side: m.side });
    if (lit.map) lit.map.anisotropy = 4; if (tint) lit.color.multiply(tint); o.material = lit; o.castShadow = castShadow; o.receiveShadow = false; });
}
```
- Standard-to-Lambert swap keeps color/map and removes PBR cost. Keep Standard only on hero props with `metalness <= 0.1`, `roughness >= 0.6`. Drop `normalMap` on small/far objects. Textures loaded by GLTFLoader are already tagged sRGB for color; normal/roughness are not - do not retag.
- Kenney/Quaternius palette atlases (few colors): set `map.minFilter = THREE.NearestFilter; map.generateMipmaps = false` to avoid color bleed between palette cells at distance.
- Palette harmony: multiply `material.color` by a biome tint (~0.9-1.1) or shift HSL slightly so imports match own sculpts. Lift dark photo textures with `color.setRGB(1.2,1.2,1.2)`. Replace transparent blending with `alphaTest: 0.5`; leaves `side: DoubleSide` only when needed.
- Static props: `matrixAutoUpdate=false`, `updateMatrix()`. Sink bases 3-5 cm into terrain. Add a contact blob (see lighting skill) instead of shadows.

## 6. Instancing loaded models
```js
const { scene } = await loadModel('assets/models/tree_a.glb'); const parts = [];
scene.updateMatrixWorld(true);
scene.traverse((o) => { if (o.isMesh) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.deleteAttribute('uv1'); parts.push(g); } });
const geo = mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));      // BufferGeometryUtils; same attributes on all parts
const inst = new THREE.InstancedMesh(geo, sharedMaterial, count);                   // then setMatrixAt/setColorAt jitter as in the landscape skill
```
- Multi-material models: merge parts that share a material; multi-material merge needs `groups` (extra draws) - bake colors into vertex colors or one atlas first. Skinned/animated animals: `SkeletonUtils.clone(scene)` (not InstancedMesh); keep to a few per view and share the mixer clip files.
- Make 2-3 variants per species (different GLBs or scale/color jitter) so groves do not look cloned.

## 7. Fallbacks, tests, memory
- Fallback props (merged icosphere tree, box-free rounded rock) so a failed load still shows a believable scene; log once, never block gameplay or throw inside the frame loop.
- Preload per area with `THREE.LoadingManager` and show progress; load lazily when entering a kingdom; dispose on leave: geometry, material, textures (`texture.dispose()`, and `image.close?.()` for ImageBitmap) - GLTF bitmaps are not garbage-collected automatically (GLTFLoader docs).
- CI: a manifest of every asset path; HEAD-check each (404 = fail), `renderer.info.memory.textures/geometries` stable after walking out and back.
- Do not hotlink Poly Haven/ambientCG downloads at runtime; do not fetch at runtime from APIs.

## 8. Cheap-first order
1. Try procedural low-poly first for simple shapes. 2. Pick Kenney/Quaternius kit pieces (already low poly). 3. Poly Haven models only after `simplify`/`resize`. 4. Meshopt, then KTX2 only if textures are large. 5. Instance, restyle, credit.

## Visual checklist
- [ ] Imported props match the scene palette and rounding; no photoreal textures beside cartoon sculpts.
- [ ] Scale correct (door/tree/animal heights), base on ground, no floating/buried pieces.
- [ ] No black/white models (color space, missing lights, or `vertexColors` mismatch); no stretched UVs.
- [ ] Draw calls and texture MB within budget; fps >= 50 on iPad profile; load time acceptable on cell/Wi-Fi.
- [ ] Credits listed; license file kept; fallback tested by blocking the asset URL.
