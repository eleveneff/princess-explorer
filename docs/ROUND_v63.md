# Round v6.3 (Princess Explorer)

Written Dec 15, 2026 by Kiwi for John's Gemini. Protocol: [GEMINI_ROUND.md](GEMINI_ROUND.md). Queue: [QUEUE.md](QUEUE.md). Branch: `gemini/v63-swan-standalone` (stream 1 only; each later stream gets its own `gemini/v63-<name>`).

## Why
John (Dec 15): "Can we have the Swan Boat ride be a standalone game that drops other memory? Same as when she leaves the main kingdom to other kingdoms?"

## How kingdom travel works today (v55 Frostmere, v56 Coral Cove)
- `enter()`: fade out, `endBoats()`, `releaseCastle()`, `parkHome()`, build the kingdom Group, add it to the scene, fade in.
- `parkHome()` (v55.js:281) only does `scene.remove` on every home child and keeps them in a `parked[]` list. **Nothing of the home kingdom is disposed.** It stays in JS and GPU memory.
- `leave()`: fade out, `disposeTree(world)` (GameKit.disposeGroup) on the kingdom and its sky, `restoreHome()` (scene.add of the parked list), put her at the gate or fountain, fade in. So the *other* kingdom is freed on exit; the home kingdom is not.
- The swan ride is not a scene at all. v54 builds the river inside the home world; `rideCull()` hides props each frame and un-hides them as she sails (Gemini's Dec 14 audit: 297 -> 466 draws), and `popScore()` makes a new CanvasTexture and Sprite per pickup.

## Measured today (live v6.2, software GL, 1194x834 pr 0.75, heap read after gc)
| State | Draws | Triangles | GPU geometries / textures | JS heap |
|---|---|---|---|---|
| Home start | 353 | 898k | 825 / 32 | 125 MB |
| Swan ride, u 0.42 | 343 | 560k | 908 / 38 | 126 MB |
| Swan ride, u 0.8 | 274 | 463k | 967 / 41 | 126 MB |
| Swan ride, after a few loops | 389-394 | 905k | 1054 / 45 | 146 MB |
| Frostmere inside (home parked) | 324 | 148k | 1172 / 68 | 136 MB |
| Back home after Frostmere, loop 4 | 498 | 920k | 1135 / 55 | 162 MB |
| Coral Cove inside | 273 | 87k | 1357 / 78 | 160 MB |
| Back home after Cove, loop 2 | 763 | 968k | 1406 / 78 | 180 MB |
A kingdom round trip adds about 8 MB and 45-135 geometries, and home draws climb to 500-760.

## Stream 1: the swan ride as its own scene (specs/swan-standalone-v63.json)
Build `v63.js` (loaded after v57.js) with `PrincessExplorer.v63.swan = { enter, exit, active, setU, dock }`.
- **enter()** (from the dock prompt, boat owned): fade, `endBoats()`, `releaseCastle()`, park the home as v55 does, then **free it**: traverse the parked roots and dispose geometries, textures and materials (three.js re-uploads on the next render) and drop duplicate caches (popScore canvases, ride-cull lists). Build `v63-swan-world`, a Group made only for the ride: the river corridor from `PE.v54.samples()` (about 40 m either side), banks, the 3 bridges, the 2 locks (3 questions, then 20 coins once, as now), lilies and star pickups, sky and fog, and a cheap castle skyline backdrop (one merged mesh, <= 3k tris). No per-frame culling.
- Reuse v54's river logic (pose, steer, chase camera, `bag()` finds and passport) so controls and saves behave the same. Pool the pickup sprites (max 4).
- The river ends still lead to Frostmere and Coral Cove. Leaving the ride that way must not restore the home twice and must not park the ride: dispose the ride, keep the home freed, and let the kingdom's own `leave()` restore it.
- **exit()**: fade, `GameKit.disposeGroup` on the ride, `restoreHome()`, put her on the dock with the boat parked, restore camera and fov. Coins, saves, owned items and finds stay exactly as they were.
- If the JS heap cannot drop (parked meshes keep their arrays), say so in LESSONS.md with the numbers. GPU memory must drop and the heap must not grow; a lower heap in the ride is a stretch you may report.

## Stream 2: four red tests and the title (specs/suite-green-v63.json, specs/version-v63.json)
Fix `fixes`, `castle-polish`, `cove-perf` and `garden-e` for the right reason (details in the spec), add them to SUITE, and bump every version label to v6.3 including the page title and the heading.

## Stream 3: triangle diet (specs/tris-v63.json)
898k -> <= 450k (hard), <= 300k (stretch). Where the triangles are is in the spec. Keep the props: a coverage check like Captain's will be added.

## Hard rules
No coin inflation (a 3-in-a-row gate pays 20 total), saves migrate with optional fields only, 50+ fps on iPad, 400 draws. Push only to your `gemini/v63-*` branch; never to main; never to eleveneff/princess-explorer. Report the SUMMARY block verbatim.
