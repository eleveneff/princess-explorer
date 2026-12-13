---
name: three-lighting-and-color
description: Use when setting up or fixing renderer color management, tone mapping, lights, shadows, fake ambient occlusion, environment lighting, palettes and fog in a three.js (r186, no build step) kids' game so scenes are bright, saturated and soft, never washed-out or muddy, on iPad Safari at 50+ fps.
---
# Lighting and color (three.js r186, iPad budget)

Style target: bright, saturated, soft N64-style. Light the scene with a hemisphere + one sun, soften with blobs and vertex AO, and protect color with a correct pipeline. Do not chase realism with IBL, SSAO or many lights.

## 1. Color management (get this right first; most "washed out/dark" bugs live here)
- Defaults in r186 are already right: `THREE.ColorManagement.enabled = true`, `renderer.outputColorSpace = THREE.SRGBColorSpace`. Do not set outputColorSpace to linear unless you do your own output pass. Do not use removed APIs from older tutorials (`outputEncoding`, `gammaFactor`, `physicallyCorrectLights`, `useLegacyLights`) - Discover three.js tips pages still show them.
- Textures holding COLOR (`map`, `emissiveMap`, sky/ground CanvasTextures, sprite textures): `tex.colorSpace = THREE.SRGBColorSpace`. Textures holding DATA (`normalMap`, `roughnessMap`, `metalnessMap`, `aoMap`, `alphaMap`, `bumpMap`, splat/mask DataTextures, toon `gradientMap`): leave `NoColorSpace`.
- `THREE.NoColorSpace === ''` is falsy. Assign it directly (`tex.colorSpace = THREE.NoColorSpace`), never inside an `if (value)` check, or a normal map stays sRGB and lit water goes white.
- Colors: `new THREE.Color(0xff8800)` / `setHex` / `setStyle` convert sRGB to linear automatically. `color.setRGB(r,g,b)` assumes LINEAR unless you pass `THREE.SRGBColorSpace` as 4th arg. Vertex-color attributes are linear: fill them from `Color` objects.
- Custom `ShaderMaterial`: add `#include <tonemapping_fragment>` and `#include <colorspace_fragment>` at the end of `main()`, or colors look dark/flat. Post-processing needs an `OutputPass` (avoid post on iPad anyway).
| Texture role | colorSpace | Notes |
|---|---|---|
| map, emissiveMap, lightMap, sky/ground canvas, sprite | SRGBColorSpace | color data |
| normalMap, roughness/metalness/ao/alpha/bump, splat, gradientMap | NoColorSpace ('') | data, never sRGB |
| HDR/EXR environment | LinearSRGBColorSpace | rarely needed here |
- Symptoms: whole scene too dark = missing sRGB output; pale/chalky = double conversion or color texture tagged linear; mud on a lit texture = data map tagged sRGB or albedo photo too dark.

## 2. Renderer setup
```js
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));   // iPad is 2; adaptive floor 1.25 when fps < 50
renderer.toneMapping = THREE.NeutralToneMapping;                // see below
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;  // PCFSoftShadowMap is deprecated/removed in r186 and logs a warning
```
- Tone mapping is a per-material fragment op (cheap). `NeutralToneMapping` (Khronos PBR Neutral) keeps base colors saturated - best for kids' stylized scenes. `ACESFilmicToneMapping` shifts hue, desaturates and darkens brights (dull). `AgXToneMapping` is flat/desaturated. `NoToneMapping` is fine if lights never clip; then keep light sum <= ~1 per channel. Exposure 0.9-1.15 only.
- `material.toneMapped = false` for sky domes, UI sprites and emissive signs that must keep exact palette hex.
- Fog is applied AFTER tone mapping and output conversion (meshphong `tonemapping_fragment`, `colorspace_fragment`, `fog_fragment`), and `fog.color` is converted to output space. So fog hex = the horizon pixel hex exactly when the sky material is `toneMapped:false`.

## 3. Light rig (cheap and bright)
Intensities are physical-units style since r155 (no legacy PI scaling). Start values for Lambert/Phong; tune by looking, then by mean luminance (section 9).
```js
const hemi = new THREE.HemisphereLight(0xbfe6ff, 0xd9c79a, 1.3);       // sky blue top, warm sand bounce; no shadows, ~free
const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);                 // warm; elevation 45-60 deg, azimuth 3/4 front-side
const fill = new THREE.DirectionalLight(0xcfe3ff, 0.5);                // optional cool fill from opposite side, castShadow false
scene.add(hemi, sun, sun.target, fill);
```
- Exactly ONE shadow-casting light. Point/spot shadows cost 6x/1x extra scene passes - avoid outdoors. Use <=2 point lights anywhere; indoors use emissive fixtures + 1 warm point light.
- Never add/remove lights at runtime (forces shader recompiles/stutter). Change `intensity`/`color` instead (set 0 to "remove").
- Per-biome bounce: swap `hemi.groundColor` on entry (ice blue, sand, petal pink) and restore on exit.
- Materials by cost: Basic < Lambert < Phong < Standard. Use Lambert for terrain/foliage/props, Phong only where a glint is wanted (water, gems), Standard/Physical only for a few hero objects. Avoid `MeshPhysicalMaterial` transmission/clearcoat (extra scene pass). `MeshToonMaterial` with a 3-4 px `gradientMap` (`NearestFilter`, NoColorSpace) is an optional stylization.

## 4. Shadows tuned for iPad (r186)
- r186 `PCFShadowMap` = hardware 2x2 compare x 5 Vogel-disk taps rotated per pixel. `light.shadow.radius` (default 1) widens it: 1-2 is soft and clean; above ~3 shows noise. `light.shadow.intensity` (0-1, r186) lightens shadows: use 0.55-0.75 so shadows stay friendly, not black.
- Map size 1024 (2048 only for a hero close-up); a player-centered ortho frustum of +-15-25 m with tight near/far. Smaller frustum = sharper, cheaper, less bias trouble.
```js
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
const e = 20, cam = sun.shadow.camera; cam.left = cam.bottom = -e; cam.right = cam.top = e; cam.near = 1; cam.far = 80; cam.updateProjectionMatrix();
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 1.5; sun.shadow.intensity = 0.65;
const texel = (2 * e) / 1024, lightDir = new THREE.Vector3().subVectors(sun.position, sun.target.position).normalize();
const zAx = lightDir.clone(), xAx = new THREE.Vector3(0, 1, 0).cross(zAx).normalize(), yAx = zAx.clone().cross(xAx), v = new THREE.Vector3();
function followShadow(p) {                  // each frame with the player position; snaps the light camera to whole shadow texels = no shimmer
  const x = Math.round(p.dot(xAx) / texel) * texel, y = Math.round(p.dot(yAx) / texel) * texel;   // light-space right/up (matches lookAt with up=Y)
  v.set(0, 0, 0).addScaledVector(xAx, x).addScaledVector(yAx, y).addScaledVector(zAx, p.dot(zAx));
  sun.target.position.copy(v); sun.position.copy(v).addScaledVector(lightDir, 50); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); }
```
- Bias: start `bias -0.0005`, `normalBias 0.02-0.06` (about 1-2 world texels). Acne on slopes => raise normalBias; floating shadows (peter-panning) => lower it.
- Casters: characters, animals, a few hero props. NOT terrain, NOT instanced groves (doubles their draw cost; use blobs). Terrain/props receive only. Every caster's draw calls are paid again in the shadow pass - count them in the draw budget.
- Static scenes: `sun.shadow.autoUpdate = false` and set `needsUpdate = true` when something moves. Turn shadows off (`renderer.shadowMap.enabled=false`) during mini-games/interiors that do not need them; reallocating on toggle is a hitch, so flip `castShadow` instead where possible.
- Use `THREE.CameraHelper(sun.shadow.camera)` once while tuning, never in production.

## 5. Fake and baked ambient occlusion (best look per cost)
- Contact blobs: one 64x64 radial-gradient `CanvasTexture` (center `rgba(20,34,48,.55)` to 0 alpha), one `InstancedMesh` of `PlaneGeometry` rotated flat, `MeshBasicMaterial({map, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1, fog:true})`, y = ground + 0.02, scale = prop radius x 1.6. Tint toward the ground hue, not pure black. Cache the texture at module scope.
- Vertex AO: bake darker vertex colors toward trunk bases, wall/ground joins and crevices (0.65 to 1.0 by height or by distance to neighbors) when building merged geometry. Zero runtime cost. Grass tufts: dark base to bright tip.
- Light/AO maps: `material.aoMap` / `lightMap` read the second UV set when `tex.channel = 1` and the geometry has a `uv1` attribute; `aoMapIntensity` 0.6-1. Bake offline or from a one-time canvas render; not for every prop.
- Do not use SSAO/GTAO post-processing on iPad.

## 6. Environment lighting (RoomEnvironment/PMREM) only when cheap
```js
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;   // import from three/addons/environments/RoomEnvironment.js
scene.environmentIntensity = 0.35; pmrem.dispose();                          // generate once at boot, never per frame
```
- In r186 `scene.environment` applies to Standard, Lambert AND Phong materials (renderer source). Turning it on shifts the whole game's look and adds a cube-UV sample to every lit fragment. Default to hemisphere light; use IBL only for a few shiny hero Standard materials by setting `material.envMap` on them and leaving `scene.environment = null`. Keep `environmentIntensity` 0.2-0.5.

## 7. Per-biome palettes (hex starting points; all saturated and light)
| Biome | Sky top / horizon (= fog) | Hemi ground | Ground base | Accent |
|---|---|---|---|---|
| Meadow | 4aa8f0 / cfeeff | d9c79a | 7ed957 | ffd84a, ff7aa8 |
| Snow | 7fb6ee / e6f3ff | b9d6f2 | f2f8ff | 6fd3ff |
| Tropical cove | 3cc6ee / d5f6ff | f0dba8 | f3e3b0 | 2fd6c8, ff8a5c |
| Blossom | 8cc8f5 / ffe9f2 | f6c9d8 | a6e08a | ff8fb8 |
| Desert/dusk | ff9a62 / ffe0b0 | d9a066 | e8c27a | 6a4fb0 |
Keep ground luminance a bit above mid-gray, shadows tinted blue/purple (hemi ground + shadow intensity), never gray. Warm sun + cool fill gives depth cheaply.

## 8. Fog matched to sky
```js
scene.fog = new THREE.Fog(horizonHex, farDist * 0.45, farDist);   // linear fog; near ~40-50% of far
scene.background = new THREE.Color(horizonHex);                     // fallback if no dome
```
- Fog far = camera far x 0.9 and >= the farthest visible cull distance. Dome and sky sprites `fog:false`. Water: test with fog on/off (dark fog turns clear shallows navy).
- Change fog/sky on kingdom entry with a 0.4-0.6 s lerp and restore on exit; an instant swap flashes. Never fog with gray or white by default.

## 9. Keeping scenes bright (measurable)
- Screenshot each biome and compute mean luminance of the frame: target 0.40-0.60 (0-1), <2% clipped pixels, no large area below 0.12 except deliberate shadows. Fix order: texture tagging, tone mapping, hemisphere intensity, ground texture brightness, then sun.
- Photo albedo is usually dark: brighten the source tile or set `material.color.setRGB(1.3,1.3,1.3)` on unlit-ish ground (values >1 multiply the map; three.js manual does 1.5). Never fix a dark texture by raising the sun to clipping.
- Shadows too black = lower `shadow.intensity`, brighten `hemi.groundColor`. Whites clipped = lower sun or hemisphere, use Neutral tone mapping.

## 10. Gotchas and debug recipe
- Debug split: `scene.overrideMaterial = new THREE.MeshBasicMaterial({color:0x00ff00})` - if objects appear, the problem is lights; if textures look wrong with lights on, it is color-space tagging.
- Avoid `AmbientLight` as the main fill: it flattens form and washes color. Hemisphere gives top-down variation for free.
- `lightMap`/`emissiveMap` hold color: tag sRGB. `aoMap` holds data: `NoColorSpace`.
- Glowing signs/lanterns: `emissive` + `emissiveIntensity` 1-2 on Lambert, `toneMapped:false` if it must stay pure; do not add point lights for glow.
- `antialias:true` with DPR 2 on iPad is usually affordable; if fps drops, lower the pixel ratio (to 1.25-1.5) before removing antialias, and before reducing shadow quality.
- Changing `toneMapping`, `shadowMap.type` or light count at runtime recompiles every material (`material.needsUpdate = true`); set them once at boot.
- Foliage with `alphaTest` that casts shadows needs `customDepthMaterial` with the same alphaTest, otherwise shadows are solid cards - simply do not cast from foliage.
- Verify the final look at iPad-sized viewport (about 1180x820 CSS px, DPR 2) in headless Chromium for layout, but judge color on a real device when possible; software renderers do not show iPad fps.

## Cheap-first order
1. Correct color spaces + Neutral tone mapping. 2. Hemisphere + sun, no shadows. 3. Contact blobs + vertex AO. 4. One small texel-snapped shadow for characters. 5. Fog = sky horizon. 6. Biome palettes. 7. Only then IBL on hero materials.

## Visual checklist
- [ ] Greens are lively (not olive), whites are not gray, skies not teal-beige.
- [ ] Shadows are soft, blue-tinted, light; no acne stripes, no peter-panning, no shimmer while walking.
- [ ] Every prop touches the ground via a soft blob; no hard dark discs from the air.
- [ ] Horizon blends: fog color == dome horizon color, no band or flash on biome change.
- [ ] Mean luminance 0.40-0.60; `renderer.info.render.calls` includes shadow casters; console has no PCFSoftShadowMap warning.
