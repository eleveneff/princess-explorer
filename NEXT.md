# NEXT — Frostmere round 1

Branch `cursor/frostmere-round-1-ff01`. Draft PR only. Do not merge.

Read `docs/LESSONS.md` before the next round and append one dated line per new lesson.

## This round

- `docs/plan-frostmere.md` is the plan. `docs/LESSONS.md` is the shared builder file.
- `v55.js` is Frostmere: Aurora Gate both ways. The gate costs 40 coins once (saved; later trips are free). Frost Lock is still 20 once. Home unloads while Frostmere is up. Maps, Weather Watch, Aurora Snow, the snowflake passport, and optional `state.v55`.
- Weather Watch was checked against NOAA JetStream (cloud color and the hydrologic cycle). No new sound this round.
- Home polish in `v54.js`: the bridge deck is flat, the soffit rises 1/6 of the span, and the swan is a lathed hull with wings, a neck, and a seat. `v51.js` no longer fades that boat.
- Frostmere ground uses vendored ambientCG snow and ice. Pines are one instanced grove mesh, with drifts, snow-capped rocks, and a pale ice path. Named spots (Fox Run, Glint Basin, Penguin Shore) are open circles. The cabin camera sits near head height with a wider indoor view, wood walls, a shelf, and the fireplace glow. Meshes within about 0.6 m of the lens fade. The home Aurora Gate sits on the sampled hill, and its ice spikes stay on the side posts so the portal is clear. Press E talks to Aurora. The weather lesson pays once a day. Spot visits pay 1 coin each, once. Exit to Fountain leaves the kingdom. The cabin floor is warm wood with a rug.

## Not built yet

- Round 2 skating at Mirror Rink.
- Round 3 sledding and animals.
- Round 4 aurora, Daily Three facts, tablet pass.
- New sound (Kenney, Freesound CC0, OpenGameArt), with a mute toggle.

## Checks

Frostmere draw calls: ground 276, aerial 276, cabin 305. Budgets are 380, 280, and 310. Home river suite reported 389 draw calls. Home prompts stay hidden in Frostmere, and Frostmere prompts stay off at home. Foxes, penguins, and polar bears are one instanced sculpt each.

| Suite | Result |
| --- | --- |
| v55 | 26 passed, 0 failed |
| v54 | 14 passed, 0 failed |
| v53 | 39 passed, 0 failed |
| v52 | 13 passed, 0 failed |
| castle-polish | 20 passed, 0 failed |
| v51-camera | 8 passed, 0 failed |
| v47 | 20 passed, 0 failed |
| v47-qc | 11 passed, 0 failed |
| v46 | 11 passed, 0 failed |
| v45 | 29 passed, 0 failed |
| garden | 22 passed, 0 failed |
| garden-e | 8 passed, 0 failed |

Headless SwiftShader tablet fps stays very low (v54 reported 1 fps at 4× throttle). That is the software renderer, not a phone.
