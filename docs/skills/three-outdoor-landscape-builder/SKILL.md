---
name: three-outdoor-landscape-builder
description: Use when building or upgrading outdoor terrain, vegetation, ground cover, shorelines and paths in a three.js (r186, no build step) kids' game so worlds look full, soft and rounded while holding 50+ fps and about 300-400 draw calls on iPad Safari.
---
# Outdoor landscape builder (three.js r186, iPad budget)

Style target: friendly N64-style - smooth rolling hills, rounded bright trees, dense but simple ground cover. Not photoreal. Fullness comes from layers and clustering, not from polygons.

## Budget (heuristics, verify with `renderer.info.render.calls/triangles`)
| Layer | Draws | Notes |
|---|---|---|
| Terrain | 1-3 | one mesh per kingdom/island, 64-160 segments per side (<=25k verts) |
| Trees/bushes/rocks | 1 per species per LOD per cell | InstancedMesh, merged vertex-color geometry |
| Grass + flowers | 2-5 | instanced tufts near the player only |
| Paths/decals/blobs | 1-3 | one instanced quad mesh each |
| Props, buildings, characters | 60-150 | merge static pieces per building |
Triangles: aim <=400k visible. Textures: ground 512 (1024 hero), anisotropy <=4. Pixel ratio capped at 2.

## Cheap-first order (stop when it looks full)
1. Smooth heightfield + vertex colors (no textures) - 1 draw.
2. Instanced groves with per-instance color/scale/rotation.
3. Soft contact blobs under every prop (one instanced mesh).
4. Path/shore color blending in vertex colors.
5. One tiling ground texture multiplied over the vertex colors.
6. Grass tufts + flowers ring around the player.
7. Far impostors, ridge/backdrop ring, then fog tuning.
8. Only if still flat: splat map or macro-variation shader.

## Terrain shape and colors
Use `PlaneGeometry` rotated flat, displace with low-frequency noise (2-3 octaves), flatten gameplay pads with `smoothstep`, and share ONE `heightAt(x,z)` between mesh, collision, camera and prop placement.
```js
const geo = new THREE.PlaneGeometry(W, W, N, N); geo.rotateX(-Math.PI / 2);
const tmp = new THREE.Color(), p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
for (let i = 0; i < p.count; i++) {
  const x = p.getX(i), z = p.getZ(i), h = heightAt(x, z); p.setY(i, h);
  const slope = Math.min(1, Math.abs(h - heightAt(x + 1, z)) + Math.abs(h - heightAt(x, z + 1)));
  c.set(0x7ed957).lerp(tmp.set(0xa8e063), noise2(x * .05, z * .05));      // grass A/B patches
  c.lerp(tmp.set(0xc9b27c), smoothstep(waterY + .6, waterY + .1, h));      // sand near water
  c.lerp(tmp.set(0x9aa0a6), smoothstep(.35, .8, slope));                   // rock on slopes
  c.lerp(tmp.set(0xe8d8a0), 1 - smoothstep(pathW, pathW + 1.2, distToPath(x, z))); // path, feathered
  col.set([c.r, c.g, c.b], i * 3);                                         // Color.set(hex) already linear
}
geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, map: grassTex }));
```
- Vertex colors are linear; build them with `THREE.Color.set(hex)` (auto-converts) - never raw `r/255` of an sRGB value.
- Keep colors saturated and bright; the texture `map` multiplies them, so use a LIGHT neutral tile (see lighting skill) or colors go muddy.
- Rounded look: more segments near the player, gentle noise (amplitude <= 25% of wavelength), no sharp creases; `computeVertexNormals` after displacement.

## Tiling ground without visible repeats
- Tile 512 px, `wrapS=wrapT=RepeatWrapping`, `colorSpace=SRGBColorSpace`, `anisotropy=4`, one repeat per 3-6 m. A tile with strong features (flowers, stones) repeats visibly: use low-contrast tiles.
- Break the grid cheaply: (a) vertex-color patches above (free); (b) sample the map twice at different scale/rotation and average, one `onBeforeCompile` edit (2 texture reads, ground only):
```js
mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>',
 'vec4 a = texture2D(map, vMapUv); vec2 u2 = mat2(.8,.6,-.6,.8) * vMapUv * .173; vec4 b = texture2D(map, u2);' +
 'diffuseColor *= mix(a, b, .5) * 1.15;'); };
```
- (c) Splat map for 3-4 layers (grass/dirt/sand/rock): one 128-256 px RGBA `DataTexture` (`NoColorSpace`, LinearFilter) + 3-4 tile samples = ~5 reads. Costs real fragment time on iPad: only add if vertex colors can't give the variety. Never use displacement/parallax/normal maps on ground.
- Instanced decal quads (dirt patches, flower beds, mud) with `polygonOffset` hide repeats at zero extra draws beyond one mesh.

## Instanced vegetation (the backbone)
Build each species once as ONE merged geometry with baked vertex colors (trunk brown, canopy green) via `BufferGeometryUtils.mergeGeometries` (from `three/addons/utils/BufferGeometryUtils.js`). Material: white base `color`, `vertexColors:true`, Lambert.
```js
const mesh = new THREE.InstancedMesh(treeGeo, treeMat, MAX); const d = new THREE.Object3D(), col = new THREE.Color();
for (let i = 0; i < n; i++) {
  const s = 0.8 + rnd() * 0.6;                                   // size variety 0.8-1.4
  d.position.set(x, heightAt(x, z) - 0.05, z);                    // sink trunk 5 cm
  d.rotation.set((rnd() - .5) * .08, rnd() * 6.283, (rnd() - .5) * .08); // lean +-2.3 deg
  d.scale.set(s * (0.9 + rnd() * .2), s, s * (0.9 + rnd() * .2)); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
  col.setHSL(0, 0, 1).multiplyScalar(0.94 + rnd() * 0.12); mesh.setColorAt(i, col);   // +-6% brightness
}
mesh.count = n; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; mesh.computeBoundingSphere();
```
- `instanceColor` multiplies the vertex/material color, so white-base + jitter is correct. For hue variety (autumn, blossoms) pick 3-5 palette colors, not random hues.
- Reuse one module-level `Object3D` dummy; never allocate in frame loops. Park hidden instances at `y=-100` - NEVER scale to ~0 (stretches into screen-filling slivers). Prefer reducing `mesh.count` after sorting live instances first.
- `frustumCulled` uses the cached bounding sphere: call `computeBoundingSphere()` after changing matrices or instances vanish at the screen edge. Split big worlds into ~40-60 m cells with one InstancedMesh per species per cell so the GPU/CPU skips off-screen cells.
- Do NOT create a Mesh per tree. Foliage uses `alphaTest:0.5` cutouts (depthWrite on), never sorted transparency.

## Clustering and composition (fullness without cost)
- Place by jittered grid or Poisson-disc (min spacing 1.5-2.5 m), accepted by a noise mask `fbm(x,z) > 0.1` so props form groves, clearings and edges, not uniform confetti.
- Three depth layers: foreground ground cover (<=15 m), mid groves (15-60 m), backdrop ring (80-150 m of big rounded hills/tree silhouettes dimmed by fog) that hides the world edge.
- Size gradient in a grove: tall hero trees in the middle, small trees/bushes/rocks at the rim, flowers at the very edge. Add 1-2 landmarks per 40 m and place small props (rocks, stumps, flower tufts) in clusters of 3-7.
- Keep-out masks: paths, gates, spawn pads, mini-game rings, camera sightlines to hero props. Reject points inside them (use the same `distToPath`).
- Empty-space rule: no 12 m disc at eye height without at least ground cover and 2 props. Check by screenshot at eye height, not just aerial.

Placement helper (jittered grid + noise mask + keep-outs), deterministic so saves/tests are stable:
```js
function scatter(seed, x0, z0, size, step, accept) {            // returns [{x,z,s,r}] using a seeded rnd
  const out = [], rnd = mulberry32(seed);
  for (let gx = x0; gx < x0 + size; gx += step) for (let gz = z0; gz < z0 + size; gz += step) {
    const x = gx + (rnd() - .5) * step * .9, z = gz + (rnd() - .5) * step * .9;
    if (noise2(x * .03, z * .03) > 0.1 && accept(x, z)) out.push({ x, z, s: .8 + rnd() * .6, r: rnd() * 6.283 });
  }
  return out;                                                      // accept() = outside path/gate/pad masks, above waterY+.3
}
```
Re-bucketing by distance (every 250 ms, not per frame): write live instances to the front of each buffer and set `mesh.count`:
```js
function rebucket(cell, cam) { let n0 = 0, n1 = 0, n2 = 0;       // near / mid / far InstancedMeshes of one species
  for (const t of cell.items) { const d = Math.hypot(t.x - cam.x, t.z - cam.z);
    const k = d < 35 ? 0 : d < 80 ? 1 : d < 150 ? 2 : -1; if (k < 0) continue;   // beyond fog far: dropped, not scaled to 0
    const m = cell.meshes[k], i = k === 0 ? n0++ : k === 1 ? n1++ : n2++; m.setMatrixAt(i, t.matrix); m.setColorAt(i, t.color); }
  [n0, n1, n2].forEach((n, k) => { const m = cell.meshes[k]; m.count = n; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }); }
```

## Grass and flower fields that stay cheap
- Tuft = 2-3 crossed quads or 3 low blades (<=12 tris), vertex-color gradient (dark base to bright tip = free AO). 3-8k instances in a ring of 20-30 m around the player; re-seed cells by a hash of integer cell coordinates so patches are stable while walking.
- Flowers: tiny low-poly blossom (<=20 tris) with `setColorAt` from a 4-6 color palette, placed in clumps by noise mask. Use `alphaTest`, never blended grass.
- Wind: one `onBeforeCompile` vertex edit shared by all foliage: `transformed.x += sin(uTime + instanceMatrix[3].x * .5) * position.y * .06;` with ONE shared uniform updated once per frame. Each distinct edit adds a shader variant - keep one.
- Fade-out: scale grass by distance bucket (swap to a smaller count), do not hard pop; fog far >= grass range.

## Distance LOD and billboard impostors
- `THREE.LOD` is per object (1 draw per object): only for a handful of hero props. For vegetation keep three InstancedMeshes per species (near ~300-600 tris, mid ~80-150, far = crossed quads or 8-20 tri blob tree) and re-bucket instances by camera distance every 200-300 ms or when the player moved >4 m (not per frame), with hysteresis ~10%.
- Impostor: render the tree once to a 128-256 px `WebGLRenderTarget`/canvas from the side, apply as `alphaTest` crossed planes (X shape needs no camera-facing code). Simple rounded blob trees (icosphere detail 1 + cone trunk) are perfect for N64 style and need no texture.
- Distances (tune with fog): near 0-35 m, mid 35-80 m, far 80-150 m, cull beyond fog far.

## Shoreline and path blending
- Shore: vertex color bands by (h - waterY): wet dark sand (-0.05..0.15), sand (to 0.6), then grass; add instanced reeds/rocks/shells along the band; slope the bank (no vertical cliffs at the waterline). Foam and water color: see `three-water-and-sky`.
- Paths: sample a Catmull-Rom curve into a polyline; color by feathered distance (above), lower terrain ~5 cm and flatten across width; edge stones/flowers as instances; gate and bridge ends on flat pads.

## Culling without making the world barren
- Cull small things first (grass, flowers, pebbles) at 25-40 m; swap big things to cheaper LODs, do not delete them; keep a minimum silhouette ring (far blob trees/hills) always on.
- Hide by moving instances to `y=-100` or lowering `count`; keep per-species distance caps in one config table (e.g. `budgets.json`) and test it.
- Fog far = 1.1x the farthest cull distance so pops are invisible; never cull hero, camera, gate or quest props.
- Static objects: `matrixAutoUpdate=false` + `updateMatrix()` once. Dispose geometry/material/texture when leaving a kingdom; load kingdoms on demand.

## Do / don't
- Do share one scatter/LOD helper across all worlds and feed fixes back to it. Don't re-write placement per mini-game.
- Do test iPad-size viewport screenshots at eye height AND aerial, plus `renderer.info.render.calls` in the walkthrough.
- Don't use per-instance shadows on foliage (use blobs); don't use dark shadow discs from the air (read as black dots); don't use high-contrast photo grass; don't leave default random rotation-less rows.

## Gotchas seen in practice
- Merging indexed sphere parts by raw vertices makes shards: `toNonIndexed()` each part (or all indexed) before `mergeGeometries`; all parts need the same attributes (add a `color` attribute to every part).
- An InstancedMesh with `count=0` is skipped; one with stale `instanceColor` shows black/white - always set colors for every live index.
- A camera inside a hill/peak mesh clears to the background color: keep camera paths on the heightfield (sample `heightAt + 1.6`) and put gate cameras on flat pads.
- `MeshLambertMaterial` with `vertexColors` plus a `map` multiplies both; if ground turns dark, the tile is too dark - brighten the tile, do not push light intensity.
- Reuse materials: one per species/biome; 30 near-identical materials = 30 programs worth of state changes even if instanced.

## Visual checklist (judge every render)
- [ ] Horizon: soft hills/trees ring, no flat beige edge or visible world end.
- [ ] No obvious tile grid; patches of lighter/darker grass visible at 20 m.
- [ ] Groves vary in size, tint and lean; no identical clones in a row.
- [ ] Eye-height shot has ground cover and 3+ props in every direction.
- [ ] Shore has a sand band and soft transition; path edges feathered, not stencil-sharp.
- [ ] Nothing floating or buried (trunk bases sink ~5 cm); no slivers/stretched instances.
- [ ] Colors bright and saturated, no gray mud; draw calls under budget; fps >= 50 on an iPad profile.
