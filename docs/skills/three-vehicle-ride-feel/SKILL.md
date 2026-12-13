---
name: three-vehicle-ride-feel
description: Use when a boat, canoe, swan, or other ride should feel like it is moving on iPad. Chase camera, wakes, bank props, and guide markers only. No post-processing.
---
# Vehicle ride feel (three.js r186, iPad)

Style target: the rider can feel speed without a motion-blur pass. A damped chase camera, a steady row of near-bank props, and a short pooled wake do that. Stay inside the 400-draw budget and 50 fps. One mesh per effect, instanced props, no extra scene passes.

## Chase cam with lag and speed-FOV
Keep a desired pose behind the hull (about 7–8 m back, 3–4 m up, looking 8–10 m ahead). Ease the camera toward that pose with `1 - exp(-k * dt)` (k around 4). Ease heading separately and slower (k around 2.4) so turns trail the bow. Drive both the behind-offset and the look target from the lagged yaw, not the live yaw. Widen fov by a few degrees as speed goes from 0 to cruise, and write it back when the ride ends. Clamp camera height above the water (about 1.1 m) after the ease and after any lens nudge. Never snap the camera back onto the desired pose or the lag disappears.

## Near-lane prop rhythm
Place reeds, lily pads, lamps, and flowers as InstancedMeshes on a steady beat along the bank (every few centerline samples, both sides, just outside the channel). The repeating spacing is what makes speed readable. One geometry per kind. Do not spawn a mesh per prop.

## Pooled speed lines, skids, and wakes
A bow wake is one V ribbon parented at the bow. The stern foam is one strip mesh with a fixed vertex count (a ring of past stern points). Push a point only after the hull moves, widen the strip as it ages, and fade it with vertex alpha. Hide both when the ride stops. The same pooled strip is a speed line or a skid: recycle points, never allocate a new mesh per frame.

## Body roll and settle springs
Share one swell function between the water and the hull. Add a small sine bob and a smaller yaw sway on top of the swell lean so the boat never looks bolted to the plane. Keep the amplitudes under a few centimeters and a few degrees.

## Pooled smoke
If a ride needs smoke or spray, use one instanced puff or one sprite and recycle its life. Do not add a particle system that allocates.

## Floating guide arrows
One torus (or one arrow) moves to the next lily or checkpoint and bobs. Hide it when the rider is already on the marker. A single sprite (`+1`) rises and fades at the pickup. Both stay `visible = false` off the ride so they do not spend a draw.

## Fog-masked distance
Match fog color to the sky horizon so far banks fade instead of being culled to nothing. Do not delete the far rhythm to save draws; let fog hide it.

## Fake gloss over reflections
A Phong water material, a slow normal map, and a fresnel rim are the gloss. Do not render the scene again for a reflection.

## Never on iPad
No SSR, volumetrics, bloom, or motion blur. No `EffectComposer`. Speed comes from the camera lag, the fov nudge, the prop rhythm, and the pooled wake.
