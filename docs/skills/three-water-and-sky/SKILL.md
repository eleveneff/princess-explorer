---
name: three-water-and-sky
description: Use when adding or fixing water (moats, rivers, lagoons, oceans, boat rides), skies, sun and clouds, shore foam, fog coordination or boat/helm cameras in a three.js (r186, no build step) kids' game that must hold 50+ fps on iPad Safari with a 300-400 draw-call budget.
---
# Water and sky (three.js r186, iPad budget)

Style target: bright, readable, rounded and stylized - gradient sky with soft cloud bands, clear turquoise shallows, white foam rim, a friendly glint. Cheap tricks beat physical accuracy.

## 1. What the official examples cost (read the source before using)
| Technique | Cost on iPad | Verdict |
|---|---|---|
| `examples/jsm/objects/Water.js` | `onBeforeRender` hides the mesh and re-renders the WHOLE scene into a 512x512 HalfFloat render target every frame (mirror camera), then a big fragment shader. Draw calls in view roughly double. | Skip outdoors. Use only in an isolated small scene (one boat in a pond) with `textureWidth/Height: 256`, or never. |
| `examples/jsm/objects/Sky.js` (r186) | One box, but per-pixel Rayleigh/Mie scattering plus a 4-octave fbm cloud loop over the whole visible sky at DPR 2. | Skip live. If you want its look, bake once into a cube render target (below). |
| Gradient dome (CanvasTexture) | 1 draw, ~6k tris at 64x48, trivial fragment cost, one small texture | Default sky. |
| Phong/Lambert water + scrolling normal map | 1-2 draws, 1 texture sample | Default water. |
| Planar reflection, SSR, refraction, `transmission` | extra scene pass or full-screen cost | Never. |
Order of work: dome and fog first (they set the mood), water color second, foam third, glint last.

## 2. Gradient sky dome (with painted clouds and a sun)
```js
function makeSkyDome(R, stops, cloudSeed) {            // stops: [[0,'#4aa8f0'],[0.35,'#9fd8ff'],[0.5,'#cfeeff'],[1,'#cfeeff']] top..horizon..below
  const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, h); stops.forEach(([t, col]) => grd.addColorStop(t, col)); g.fillStyle = grd; g.fillRect(0, 0, w, h);
  const rnd = mulberry32(cloudSeed);
  for (let i = 0; i < 26; i++) {                         // soft cloud bands just above the horizon (v 0.26-0.46)
    const x = rnd() * w, y = h * (0.26 + rnd() * 0.2), rx = 50 + rnd() * 110, ry = 8 + rnd() * 16;
    for (const dx of [-w, 0, w]) { const rg = g.createRadialGradient(x + dx, y, 0, x + dx, y, rx);   // draw wrapped copies so the seam tiles
      rg.addColorStop(0, 'rgba(255,255,255,0.65)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.save(); g.translate(0, y); g.scale(1, ry / rx); g.translate(0, -y); g.fillStyle = rg; g.fillRect(x + dx - rx, y - rx, rx * 2, rx * 2); g.restore(); } }
  const id = g.getImageData(0, 0, w, h), d = id.data;                     // +-1.5 level dither kills 8-bit banding in big gradients
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 3; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(id, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  dome.renderOrder = -1000; dome.frustumCulled = false; return dome; }
// per frame: dome.position.copy(camera.position); dome.material.map.offset.x = (t * 0.002) % 1;  // drifting clouds, 0 extra draws
```
- Use 64x48 segments (low counts like 24x16 show facets and a polygonal cap); `R = camera.far * 0.85`, never beyond far. Below-horizon stops equal the horizon color so no beige/dark band shows at eye height.
- `fog:false` and `toneMapped:false` so the painted palette is exact; set `scene.fog.color` to the same horizon hex (fog is applied after tone mapping in r186). Also set `scene.background` to it as a fallback.
- Sun: a `THREE.Sprite` with a 128 px radial-gradient texture (white core, warm halo), `AdditiveBlending, depthWrite:false, fog:false, toneMapped:false`, placed at `camera.position + sunDir * R * 0.9`, scale ~`R*0.12`. Same `sunDir` drives the DirectionalLight and the water glint.
- More clouds: 6-12 flat merged white blobs (icosahedron detail 1, scale y 0.4) as one InstancedMesh high above, `fog:false`, slow drift via instance matrix updates every few frames. Prefer painted bands; real puffs only near hero views.
- Bake the official Sky once if you need a dawn/dusk look (r186 Sky also has `cloudCoverage/cloudDensity/cloudScale/cloudSpeed/showSunDisc/time` uniforms; `turbidity` is deprecated, scale `mieCoefficient` instead): 
```js
const rt = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(1, 1e6, rt);
const sky = new Sky(); sky.scale.setScalar(450000); const tmp = new THREE.Scene(); tmp.add(sky);   // import Sky from three/addons/objects/Sky.js
sky.material.uniforms.sunPosition.value.copy(sunDir); cc.update(renderer, tmp); scene.background = rt.texture;  // re-run only when the sun changes
```

## 3. Cheap stylized water (Phong + scrolling normal map)
```js
const nrm = new THREE.TextureLoader().load('assets/waternormals.jpg'); nrm.wrapS = nrm.wrapT = THREE.RepeatWrapping; nrm.colorSpace = THREE.NoColorSpace; nrm.repeat.set(W / 6, W / 6);
const water = new THREE.Mesh(new THREE.PlaneGeometry(W, W, 64, 64).rotateX(-Math.PI / 2),
  new THREE.MeshPhongMaterial({ color: 0x2fc4d8, specular: 0x777777, shininess: 70, normalMap: nrm, normalScale: new THREE.Vector2(.2, .2),
    transparent: true, opacity: 0.82, depthWrite: false, vertexColors: true }));
water.position.y = waterY; water.renderOrder = 1;
// per frame: nrm.offset.x += dt * 0.012; nrm.offset.y += dt * 0.007;        // slow, two directions; rivers: offset along flow direction
```
- Normal map = DATA: `colorSpace = NoColorSpace` (assign directly; `''` is falsy). A mis-tagged normal map turns lit water white.
- Slow scroll (0.005-0.02 units/s), small `normalScale` (0.15-0.3). Fast, high-contrast ripples look noisy and flicker on iPad.
- Warm sun: `specular` mid-gray (not white) and `shininess` 60-90 keeps a small friendly glint. Opacity 0.75-0.9 lets the sandy bottom show through, which is a free depth cue.
- Depth color by vertex: grid 64x64 (4k tris) or finer near shore; for each vertex `d = clamp(waterY - heightAt(x,z), 0, 4)`. Write RGBA vertex colors (itemSize 4 enables per-vertex alpha with `transparent:true`): shallow turquoise `#7fe8d6` alpha .55 to deep blue `#1f8fd8` alpha .9. Keep the water mesh extent >= fog far so the water meets the horizon inside fog.
- Waves (one shared uniform, same formula on CPU and GPU):
```js
const waveY = (x, z, t) => Math.sin(x * 0.35 + t * 1.1) * 0.06 + Math.sin(z * 0.5 + t * 0.8) * 0.05;   // boats/props: y = waterY + waveY(x, z, t)
// in onBeforeCompile vertex: '#include <begin_vertex>\n transformed.y += sin(position.x*0.35+uTime*1.1)*0.06 + sin(position.z*0.5+uTime*0.8)*0.05;'
// water mesh is a child of the scene at (0, waterY, 0), unrotated, so local x/z == world x/z; offset both formulas if you move it
```
- Waves: tiny vertex sines in the shader (amplitude <= 0.15 m) and the SAME function on the CPU for boats/floating props (`waveY(x,z,t)`) so hull and water share one swell.

## 4. Shore foam, fresnel tint (one onBeforeCompile on the water material)
```js
const uTime = { value: 0 };                                   // add attribute aDepth (meters, same d as above) to the water geometry
mat.onBeforeCompile = (s) => { s.uniforms.uTime = uTime; s.uniforms.uSky = { value: new THREE.Color(horizonHex) };
  s.vertexShader = 'attribute float aDepth; varying float vDepth;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDepth = aDepth;');
  s.fragmentShader = 'uniform float uTime; uniform vec3 uSky; varying float vDepth;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>',
    '#include <normal_fragment_maps>\n float fr = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);\n' +
    ' diffuseColor.rgb = mix(diffuseColor.rgb, uSky, fr * 0.3);\n' +
    ' float foam = smoothstep(0.35, 0.0, vDepth + sin(uTime * 1.6 + vDepth * 18.0) * 0.06);\n' +
    ' diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), foam * 0.85);'); };
```
- Depth-based foam needs vertices dense enough near the shoreline (about 1 m); coarse triangles smear the band. Alternatives with the same look: a bake of the same mask into a 256-512 px `DataTexture` (`NoColorSpace`) on a second plane (+1 draw), or a foam ring stripe texture on `RingGeometry` around islands with pulsing opacity.
- Fresnel tint pulls the far water toward the sky color (prevents gray/black glare water) - increase `0.3` for glossier seas; keep it small for clear shallows.
- Shoreline blending on the terrain side: sand and wet-sand vertex colors (see landscape skill). Foam rim hides the intersection line.
- Fog: lagoon shallows can turn navy under fog; test water `fog:true` versus `false` (a bright, unfogged lagoon with a fogged horizon works) and keep the water extent past fog far.
- Frozen/ice: opaque Phong, white-blue vertex colors, high `shininess`, no scrolling; moats: smaller `nrm.repeat` and a flow offset.

## 5. Faking reflections cheaply
- Sky-tinted Phong `envMap` from the baked cube render target: `mat.envMap = rt.texture; mat.reflectivity = 0.25; mat.combine = THREE.MixOperation` (one cube sample). Or just fresnel above.
- Landmark reflections: a darker, ~25% opaque upside-down merged copy of 1-3 hero silhouettes at the shoreline (one draw), wobbled by the same sine; never a mirror pass.
- Sun glitter: an additive sprite elongated along sunDir on the water, or the Phong specular alone.
- Wake and ripples: pool of 12 instanced ring/foam quads (one InstancedMesh, `AdditiveBlending`), scale 0.5 to 3 m over 1.5 s, fade by shrinking `instanceColor` toward black (additive = invisible). No per-ring materials.

## 6. Boat and helm cameras without glare washout
- Glare comes from low pitch + sun glint + bright sky on water. Fixes: look down 8-15 degrees so the horizon sits in the upper third; keep sun direction mostly behind or beside the helm (when `dot(camDir, sunDir) > 0.8`, fade the sun sprite and glint, or drop `toneMappingExposure` to ~0.85 and restore after); mid-gray `specular`, high `shininess`; `NeutralToneMapping` to avoid clipping whites.
- Camera at least 1.6 m above the water at helm, 3-4 m behind and 2.5-3.5 m up for chase; FOV 55-65, opening 5-8 degrees at speed; near plane 0.1-0.3. Clamp `camera.y > waterY + 0.5` so it never dips under the surface. Hide any mesh within ~0.6 m of the lens (hull edge, rail, mast).
- Roll the camera +-1.5 degrees with the swell (cheap life); keep the view on the water ahead along the river/channel centerline rather than at the bank. A hull and wake must both be visible in chase shots.
- Hide old/duplicate water groups when swapping to the ride camera (stale ribbon meshes show as pale sheets).

## 7. Presets (starting hexes; keep fog = horizon)
| Setting | Sky top / mid / horizon | Water shallow / deep | Foam / glint |
|---|---|---|---|
| Sunny pond / moat | 4aa8f0 / 9fd8ff / cfeeff | 7fe8d6 / 2a9fd8 | ffffff / warm gray 777777 |
| Tropical lagoon | 3cc6ee / 8fe3ff / d5f6ff | 8ff0dc / 1fa6d8 | ffffff / 888888 |
| River | 6bb8f2 / a9dcff / e0f3ff | 8fd9cf / 3b97c8 | f4fbff / 666666 |
| Arctic / frozen | 7fb6ee / c4e0f8 / e6f3ff | cfeaff / 8ec4ee | ffffff / 999999 (no scroll) |
| Dusk (ocean ride) | 5a6fd0 / f2a0b0 / ffd9a8 | 4fb7c8 / 2a5fa8 | fff0d8 / warm 886644 |
Check each preset at eye height and from the chase camera: the horizon band and the water's far edge must be the same hue.

## 8. Cheap-first order
1. Gradient dome + horizon fog. 2. Flat tinted Phong water at the right height. 3. Depth vertex colors + opacity. 4. Foam rim + fresnel. 5. Scrolling normal map + glint. 6. Wake pool and sun sprite. 7. Baked cube envMap only if still flat. 8. Never mirror/refraction passes.

## 9. Gotchas
- Transparent water sorts after opaques: `depthWrite:false`, `renderOrder` above terrain, and do not stack several transparent planes (each adds overdraw on iPad).
- Each `onBeforeCompile` variant is a separate shader program; share one material for all same-biome water bodies.
- Texture memory: normal map 512 is enough; wrap/repeat so one tile spans 4-8 m.
- Dispose old water/sky when leaving a world; avoid creating CanvasTextures per frame; cache dome textures per biome.
- `SphereGeometry` BackSide dome with `depthWrite:false` must render first (`renderOrder -1000`), otherwise water/terrain edges show gaps.

## Visual checklist
- [ ] Sky has a smooth gradient with no banding or facets, soft clouds near the horizon, and a clean sun.
- [ ] Horizon: water, fog, dome meet with no visible seam or color jump.
- [ ] Shallows are clear turquoise with visible bottom, a white foam rim, and deeper blue away from shore.
- [ ] Glint is a small friendly sparkle, not a white sheet; helm view is not washed out when facing the sun.
- [ ] Boat/wake share one swell; camera never under water or inside hull; fps >= 50 and draws within budget with water on screen.
