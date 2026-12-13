# Shared builder lessons (Captain Adventure + Princess Explorer)
## Process
- Never merge or publish without John's explicit approval. Draft PRs only.
- Screenshot at the player's eye height as well as from the aerial view. A lush aerial can hide a bare ground camera.
- Critically review every shot at full size against real reference photos before reporting.
- Keep a NEXT.md handoff updated as you go, so nothing is lost if work is interrupted.
- After a merge, verify Pages built at the merge sha and compare the live sha256 with a cache-busted curl.
- Heavy test or screenshot sweeps run one game at a time.
## Game rules
- Problem sets have at least 3 questions, with a teach-it plus a practice question (0 coins) after a miss.
- No coin inflation; a 3-in-a-row gate before a mini-game pays 20 total. Saves are preserved; new fields are optional.
- Controls: W forward, Z back, A left, S right, D unused, arrows work, plus the on-screen E button.
## Graphics
- Use a blue gradient sky dome or background outdoors. The beige horizon came from the renderer clear color.
- Characters and animals are rounded, natural and N64-style. No stray box primitives: they read as glitches.
- Carved monuments must be relief-carved INTO the rock, not stuck-on spheres or a pale panel.
- Landmark silhouettes must match the real thing. Keep foreground props off facades and camera paths.
- Arched bridges: rise about 1/6 of span, a visible deck with thickness, rails and abutments. Raise the abutments for clearance rather than steepening the arch.
- Thin hero props (a swan boat) vanish behind banks. Give them a big silhouette and frame them from the side.
- Labels: in-character plaques on posts, never floating text blocking a landmark.
- Budget: ~380–400 outdoor draw calls via instancing; cut far trees first, never the hero, camera or gates.
- Interiors may differ from exterior scale (like the castle); dispose unused scenes when swapping worlds.
## From the American Beginnings RPG Tutor
- AI art drifts modern. Check period details and base historical faces on real portraits; otherwise use generic figures.
- Label legends as tradition; keep factual order straight on cards.
## Visual quality loop and reference library
- Every round: gather 2–3 real reference photos or concept art for each hero object, render at eye height and from the aerial view, compare side by side, fix the biggest gap, re-render, and repeat until it reads right. Then report.
- Free assets (prefer CC0; vendor them into the repo, never hotlink; compress; credit them in CREDITS.md): Poly Haven (polyhaven.com) for sky images, textures and models; ambientCG (ambientcg.com) for snow, ice, stone, grass and wood textures; Kenney (kenney.nl/assets) and Quaternius (quaternius.com) for low-poly trees, animals (penguins, foxes, bears) and props; Smithsonian Open Access 3D (3d.si.edu) for CC0 scans as shape references; NASA 3D Resources (science.nasa.gov/3d-resources) for Starfall later; three.js examples (threejs.org/examples) for water, sky and instancing techniques.
- Keep it tablet-friendly: textures 512–1024 px, low-poly, outdoor draw calls ≤380–400.
Characters stay rounded, natural and N64-style in our own style, so use the CC0 models mainly for animals, trees and props.
- Facts: use NOAA (noaa.gov) and National Weather Service JetStream (weather.gov/jetstream) to check Weather Watch's weather and earth-science facts, and the Library of Congress (loc.gov) for public-domain images (check each rights statement).
- Sound (vendor and credit, keep files small, add a mute toggle): Kenney audio (CC0), Freesound (freesound.org, CC0 filter) and OpenGameArt (check each license).
- Performance: the three.js manual (threejs.org/manual) and Discover three.js (discoverthreejs.com). Use InstancedMesh, merged geometry, atlases, dispose(), renderer.info draw-call counts, and a capped pixel ratio on tablets.
## After Frostmere round 1 (2026-11-28)
- If the castle stay-inside flag is still set, the next world is hidden and the canvas clears to the beige room color. Leave the castle, and do not let it grab the princess again, for the whole visit.
- The fade that clears the camera's view of the princess also hides a boat she is sitting in. Skip that ride mesh.
- A swan hull reads from the side as a tube with wings and a neck. A large sphere in the same place was faded out and never read as a boat.
- The Aurora Gate costs 40 coins once, saved on the visit. A short purse keeps the unlock line and adds “Not enough coins,” and the score never goes below 0. Frost Lock stays 20.
- Warm sun on an untextured Lambert disc turns snow beige. A CC0 snow map plus a cool light keeps it blue-white. A bridge reads as an arch when the deck is flat and the soffit curves, with rise about 1/6 of the span.
- A second princess has to be the same sculpt as the home princess, recolored, or she reads as a doll. Gate letters need a 1024 px high-contrast board faced at the path. From the air, plant pines in groves and do not drop dark shadow discs; they read as black dots.
- From the air, empty snow still reads as unfinished. Fill it with larger instanced groves, drifts, snow-capped rocks, and one pale ice path. Put the cabin floor on a warm unlit wood map with a rug, and keep the snow outside the walls.
- The fencing math gate will not open while the welcome panel is up or she is inside the castle. The test has to close that panel. A mesh on the camera ray has to be faded after the camera has finished moving, including a floor or the big skirt when the hit is up at her head.
- The home Aurora Gate has to sit on the sampled ground, or the arch is buried in the hill. While Frostmere is up, swap out the home obstacle list and stop both boats, or she keeps the moat controller and spawns in the basin. The weather lesson is a visit, so Press E talks to Aurora. Pay it once a day. One E button, and Exit to Fountain has to leave the kingdom.
- A cabin camera at skirt height, aimed at the floor, fills the frame with legs. Keep it near head height, widen the indoor view, stand both characters on the far side of the small room, and look at their faces so the rug and the wood walls stay in the shot. Hide a mesh that comes within about 0.6 m of the lens. A named outdoor spot needs an open circle or the frame is a pine trunk; fade trunks between the camera and the player, and do not sit the lens inside a canopy. Penguin shore needs a blue-grey ice edge and a patch of water or it reads as a white wall. From the air, height shading plus a wider river reads as a kingdom, and the extra meshes still have to stay under 280 draw calls. Spikes in the middle of the home gate read as a tree in the portal; keep them on the side posts.
- Home prompts follow her coordinates. Frostmere reuses numbers that sit on the tennis court, so while Frostmere is up the home prompt has to stay hidden and E must not open a home station. At home, Frostmere is unloaded, so its prompts stay off.
- Gluing indexed sphere parts together by their raw vertices turns an animal into shards. Turn each part into plain triangles first. Scaling a pine instance down near zero stretches it into a screen-filling polygon; move that tree underground instead.
- The home Aurora Gate stands on the rim. A walking camera in the valley looks up at the tan peaks. Put the camera on the grass at the crest, with the path on that same pad, or the arch floats in a beige sky. Move the rim cones out past the approach. A camera inside a peak mesh clears to the beige room color.
- Animal parts need high segment counts and smooth normals. A near-zero pine scale stretches into a green slash; drop those trees instead, and keep the left side of Fox Run clear of pines.

## Swan ride sources (2026-11-29)
- The chase camera runs only while she is in the boat. It lags behind her heading, and the field of view opens a little at cruise, then closes when she steps off. The walk camera is back on that same frame.
- A closed lock still stops her. Cove Lock mixes a reading question with a measurement question. A full set of lilies writes one passport line and adds 0 coins. A ribbon does not.
- She can circle the small basin past Cove Lock. In the White Channel she can turn around and ride home. The dock is where she steps off.
- Use a vendored CC0 texture where it beats a flat color, and list it in CREDITS.md. The swan stays an original sculpt. Do not copy a racing game's cars, characters, or courses. The three.js water example is a reference for motion, not a second full-scene render.
- Compare the frame with a real swan boat, a canal lock, and a lagoon before calling it done. Fix the biggest gap and look again.
- Sweep spawn, lock, and dock cameras so no mesh sits within about 0.6 m of the lens. Drive her with a real keypress and a real touch on the joystick. Keep `touch-action: none` on the canvases so an iPad drag does not cancel the touch.
- The moat camera and the garden lookAt both run inside lookAt. While she is on the river ride they have to return before they move the lens, or the chase camera never stays behind the swan. A straight-behind view hides the hull under her dress. A little side offset shows the neck and the wings. Pale see-through water hides a white hull. Paint the river an opaque blue-green, keep the glints small, and sit the chase camera close enough that the swan's back and neck fill the lower third. A castle tower between the lens and the boat has to drop out, even when the mesh is large.
- This ride is the phase 1 trial for vendored sources. Put new CC0 and the three.js example maps in `assets/vendor`, 512 px, and keep the new bytes near 2 MB. The swan stays an original sculpt.
- A boat chase sits about 7.6 m behind and 3.4 m up and looks about 10 m along the river centerline, so the view stays on the water instead of a straight chord onto the bank. The old pale sheet is the v46 stream group. Hiding only the mesh named stream-water leaves that group on screen, and showShell turns it back on. Do not repaint that stream with a dark map. Its own brook color is the clear water, and a dark recolor hides the rocks and the shallows. A normal map must use a linear color space. NoColorSpace is an empty string in this three.js, so a truthy check leaves the normal in sRGB and the lit water goes white.
- A boat chase is not a car bumper camera. Keep the lens above the water and look along the neck. The hull and the water sample one swell, and that same swell rolls the boat. A bump, a lock, and a lily each play one tone on the rising edge, and a passport line waits until the lesson card is closed.

## Swan ride water (2026-11-29)
- The pale sheet was a stale mesh. The chase camera looks at the `v46-stream` group, not the newer river ribbon. `showShell` turns that group back on every frame. Hiding only the child named `stream-water` leaves the pale sheet in the picture.
- `NoColorSpace` is an empty string in this three.js. A truthy check never assigns it, so the normal map stays in sRGB and lit water goes white. Set the color space to the linear one, or to that empty string, without testing it as a condition.
- Do not recolor the brook with a dark map. That paint covered the clear water and the sand and rocks under it, and the river went navy. The brook's own color is the clear water.
- The ride tests fail when any `/assets/` response is a 404, and when the console logs a WebGL warning. A favicon 404, the note that PCFSoftShadowMap was removed, and the headless SwiftShader notice are not asset failures.

## Coral Cove performance (2026-11-29)
- Repeated props share one draw. Palms, coral heads, shells, rocks, and dock posts are each one InstancedMesh. A palm keeps its brown trunk and green fronds by painting those colors onto one merged shape. Do not add a mesh for every palm or coral head.
- Far props drop out past the cull distance in `tests/budgets.json`. Move a far instance underground. Do not scale it near zero. A near-zero instance stretches into a slash that fills the screen.
- Fog softens the horizon. The lagoon water stays unfogged and bright. A dark recolor, or fog on that water, turns clear shallows navy.
- `tests/budgets.json` is the draw-call and fps gate. The gate times that camera's render. Under about 50 fps, or over its draw budget, fails. The whole browser frame also runs the other kingdoms' scripts, so a stopwatch on the page can read lower. The walkthrough visits every cove station and fails a blank or sky-only frame, which is a low pixel variance, plus an asset 404, a WebGL warning, or a console error.
- Lazy-loading whole kingdoms, and dropping quality when the frame rate falls, wait for a later round.
- A sign faces the path that approaches it. The back of a plane reads the words backwards, so the front side is the one the camera meets.
- On a portrait phone the coin chips stay in one short row, and Exit to Fountain sits on the bottom edge. The four play sizes, desktop, tablet, landscape, and portrait, fail the HUD test if any two controls overlap.

## Coral Cove round 4 (2026-11-29)
- When a mini-game parks the host world, park each plain Object3D and Group parent with its children. Hiding only the meshes leaves those children in the scene.
- While the cove is isolated, the host shadow map and each light's shadow cascade stay off. Turn both back on when the cove closes. A cascade left running still fills the software renderer.
- `THREE.NoColorSpace` is an empty string. Assign it directly on a normal map. A truthy check never stores it, and the map stays in sRGB.
- In software-rendered CI, log the whole-frame fps for information. The pass/fail gate stays the per-camera render time in `tests/budgets.json`.
- If a shot sweep flakes, retry only the viewport that failed. Do not rerun the shots that already wrote.

## Quick wins (2026-11-30)
- Right, wrong, coin, hit, and door cues are short Kenney CC0 files in `assets/sfx/`. The Sound button and `state.sound === false` both mute them. A muted game plays nothing.
- A lesson card, the castle-gate quiz, or a canvas mini-game covers the screen, so the world render and the world update both stop. A 3D sport keeps its own render and skips the other kingdoms' frame hooks. Closing the card resumes the same loop.
- Sport cues are a fixed pill under the HUD: 28 px white text, a dark outline, a solid color, and a shape at 32 px. Fencing says READY, PARRY, or FEINT. Tennis says WAIT or NOW. Jiu jitsu pops PERFECT or GOOD at the hit. A colored ring alone is not the cue.

## Saves and iPad settings (2026-11-30)
- The backup file is the envelope in `docs/SAVE-FORMAT.md`. Unknown fields stay in the file. A file that fails the coin check, or is not JSON, does not replace `princess-explorer-save-v1`.
- The how-to card sets `howPlayed` the first time it is stored. Settings can show the card again without clearing that flag.
- Bigger text uses `zoom: 1.25` on the question, teach-it, and story cards. The zoom is the visual size; `getComputedStyle` still reports the authored pixel size. The card's max height is divided by 1.25 so the scaled card still fits an 1180×820 iPad. With bigger text on, the reading passage is capped at 16vh so all four answers stay on that screen. Reduce motion skips confetti, the sport screen flash, and camera shake, slows the follow-camera lerp, and stops looping card animations.
- Every location reading and math list already has at least 3 questions. A miss opens the teach-it card, then a practice question that does not change coins. The Royal Math Gate pays 6, then 7, then 7, which is 20 in total. No set was short, so no question text or price changed.

## Frostmere quest chain (2026-11-30)
- Weather Watch uses the Coral Cove lesson kit. The reading is the only set that pays, and only the first clear that day: 8, then 4, then 4. A miss on that question pays 0 for it. Any other set the same day pays 0. The five outdoor proofs pay 0, including a repeat.
- Each set has 3 questions. A miss opens Let's learn it, then a practice question that does not change coins. The world stays paused while `#v55-lesson` is showing.
- The Master Weather Watcher souvenir is `passport.watcher`. It is written only after the reading and all five proofs, and it adds 0 coins. The old Frostmere stamp still marks the reading. Spot visits still pay the old 1 coin. The gate stays 40.
- Proof signs sit on the snow height, in clearings the pines skip. A sign closer than about 0.6 m to the lens is hidden, the same rule as the princess. Cabin roof snow reuses the ambientCG snow map. No new image files.
- While Frostmere is up, the shadow map and each light's shadow cascade stay off, the same pause the cove uses. They turn back on when she leaves. That keeps the iPad view at 50 fps or better.
- Walk keys live in `PE.keys`. They were cleared only on `window` blur. Opening a quiz or mini-game while W was down left `KeyW` true, so she kept walking after the card closed. The joystick set pointer capture and cleared only on pointerup and pointercancel, so a lost touch on iPad left the stick active. `PEInput.reset` clears the walk keys, the stick, the swan keys, and the castle keys on blur, visibility change, page hide, context menu, pointer cancel, touch cancel, and whenever a quiz, mini-game, or overlay class changes.
- A close-up face uses one smooth head, blush in the skin color, a crescent smile about 40% of the face width, thin brows, and a small nose. A separate cheek ball blotches the shading. A soft dark disc under the feet reads as contact, not a hard shadow blob.
- Frostmere wrong answers are a detail from the passage, an answer that is too broad, and one that is only partly true. The proof props are the thermometer, the inch pole in a drift, the three clouds, the icicle drip, and the bar chart. The question card sits on the left so the prop stays visible. The snow disc is a soft low roll, with large drifts, snow on the pine tips, rounded rocks, a short line of footprints, and a light sparkle. Those extras stay instanced or are one points mesh.

## Blossomvale (2026-12-07)
- The kingdom kit is the Frostmere shape: a 40-coin gate, home parked on entry, a 3-question reading that pays 8/4/4 the first clear that day, proofs that pay 0, a teach-it and a 0-coin practice after a miss, and a passport souvenir. Sunridge can copy `v57.js` and swap the passage, the proofs, the palette, and the gate.
- The Blossom Arch sits on the northeast lawn at (30, -20), on flat ground, away from Frostmere at (-46, -52) and Coral Cove at (2, 56). A gate on the hill at (46, -38) put the camera inside the slope and the frame cleared to beige. The gate camera has to stay locked while the shot is taken, or the home follow camera replaces it.
- A sign faces the path that walks up to it. The orchard board was turned away, so the words read backwards. Face the board at the camera.
- The treehouse room is larger than the trunk outside. Stand Rosalind beside the board, not in front of it, and keep the classroom camera far enough back that both heads stay in the frame.
- The butterfly net is a 3-in-a-row gate that pays 6, then 7, then 7, which is 20, and only the first clear that day. The catching game pays 0. `#v57-lesson` and `#v57-play` are in `worldCovered` and in the input-reset watch list, so the 3D world pauses and stuck keys clear.
- The rainbow bed stores `bloom` and `bloomDay`. A new visit day adds one step, up to 6. Daily Three can draw the meadow reading and the habitat vocab item from the shared bank.
- Life-science lines follow the USDA Forest Service pollination page: bees carry pollen, and that pollen lets flowers make seeds. A habitat is the place a living thing lives. Plants need sun, water, and soil. Counting on the proofs is primary arithmetic, not a new science claim.

## Tennis match (2026-12-07)
- Upgrade the existing Tennis Rally object. Do not add a second tennis game. The id stays `tennis`, the 3-in-a-row gate still pays 20, and the mini-game coin cap stays 10 a game and 30 a day.
- A short match is first to 2 games, with love, 15, 30, 40, deuce, and advantage. One opponent per match, rotating Lila, Pip, and Fern. The next opponent is `state.tennisOpp`, an optional save field.
- Placement is a new axis. Standing to one side of the landing ring sends the return wide. The timing window stays the same size. A wide shot can beat the opponent, but a miss is locked out for 4.5 seconds so the opponent does not miss every ball.
- A ball that clips the net is a let. The point pauses and the serve is replayed. The score does not go backwards.
- Status lines stay at 30 characters or fewer. Each lost point stores a cause, and the match card lists those causes at the end.
- The court texture and the net are drawn on top of the old court. The old white line boxes and the solid net sheet are hidden so the lines stay crisp.
- The sports camera already lerps. Tennis returns a target that follows the ball, and that same lerp smooths it. The renderer is created with antialias on.
- A tennis outfit is worn only while the mini-game is open, then the gown, boots, and crown scale are put back. Lila is her own model, with a ponytail, not a recolor of the princess.
- The blue trapezoid in the tennis sky is the low-segment cap of the home sky dome. Hide that dome, and the stream mountain, while the sports overlay is open. A smoother dome (64 by 48) keeps the cap from reading as a polygon when it is visible.
- Court lines belong on a canvas texture: doubles alleys, singles sidelines, service boxes, and the center marks. A clay fill with a sand margin reads as a tennis court. Mowing stripes read as a football pitch.
- Every new character or mini-game extends `PE.chars` in `chars.js`. Do not write a local face, limb, outfit, animal, or racket builder. A look object carries the colors, the hair, the outfit, and the species. When a character gets better, the improvement goes back into the kit so tennis, fencing, jiu jitsu, and the kingdoms inherit it. Rosalind still clones the princess, because swapping her onto the kit would change her look.
- The yellow drop under the tennis skirt is the princess's braid. `wearPrincess` hides `userData.braid` and `restorePrincess` shows it again. `PE.chars.sculptHair` adds a bun, a ponytail, strand locks, and a shine on that back view. Other games call the same helper.
- Fern's eyes, muzzle, and cheeks sit on a face group in front of the head, the same way Pip's face does. Her tail is one tapered lathe with a white tip, not a row of spheres.
- The dark rim on the princess is the ink shell. Its color is a soft `#c4a094` and its width is 0.004, so the line stays thin without a transparent pass. The tennis crowd is one instanced bear mesh plus one instanced pennant mesh along the sidelines. The tennis sky is a gradient sphere with soft clouds, local to the court and inside the fog, while the home dome stays hidden. Clay grain, scuffs, and small breaks in the lines live on the court texture. The net is a mesh texture with a white top band, a center strap, a tape box, and two posts.

## Fencing and jiu jitsu (2026-12-08)
- Upgrade the existing Royal Fencing and Balance Flow objects. Do not add a second fencing game or a second dojo. The ids stay `fencing` and `jiujitsu`. The 3-in-a-row gate still pays 20, and the mini-game coin cap stays 10 a game and 30 a day.
- `match.js` holds the shared bar, the Lila-Pip-Fern rotation, the serve wait, the recap, the follow camera, and the close that puts the gown back. Tennis scoring stays in `tennis.js` and still calls that module, so a tennis match is unchanged.
- Fencing is first to 5 touches. The moves are advance, retreat, lunge, and parry. There is no right-of-way rule. The on-guard line lights the parry window, and a touch flashes. Masks flip up between points. Whites and foils come from `PE.chars`.
- Jiu jitsu stays a timing game. The meter is grip, then sweep, then a gentle pin, with a bow between rounds. It does not keep a match score. There are no strikes, chokes, or joint locks. Gis and belts come from `PE.chars`.
- Optional save fields `fenceOpp` and `jiuOpp` remember the next friend, the same way `tennisOpp` does. They are not required save keys.
- A sport venue is an indoor room: wainscot, ceiling beams, windows, a wall board, plants, and cloth pennants. Fencing adds a strip-side lamp and benches. The dojo adds a padded mat edge and a trophy shelf with no weapons. Bear fans are the same instanced crowd as tennis, with ears, arms, and pennants. `body.a35` hides `#toast`. The fencing mask hinges at the brow: down over the face during a point, tipped onto the forehead between points. A gi is a wrap jacket, forearm sleeves, ankle pants, and a knotted belt. A touch flashes the score lamp. Coins, saves, and quizzes stay as they are.
- The sport halls call `PE.rooms` from the castle kit instead of a second room builder. That kit already has the plaster pattern, the plank floor, the dark wood, the rug, the tapestry cloth, the window glass, the chandelier parts, the balcony flower pots, the garden painting, and the sign plaque. A new prop belongs on that same kit.
- The home sky is a big sphere that `showShell` turns back on. Hide it every sport frame, or a teal facet hangs in the corner of the side camera. Fans on the camera side of the piste fill the lower corner. Seat them on the far benches, past the athletes.
- A fencing mask that is a flat disc in front of the face reads, from the side, as a plate beside the head. The down pose has to sit on the eyes and wrap the front of the head. The up pose tips that same shell onto the forehead and leaves the face clear.
- The fencing hall and the dojo should not share one rug. The salle keeps the castle rug beside a marked strip. The scoring light is a post with a red sphere and a green sphere, and it does not carry a text sign. The dojo keeps tatami, round red and cream lanterns, a glowing paper panel, and one open panel on the garden painting. The princess's fencing mask has to wrap the eyes, which sit near the middle of her head, or a side camera still sees the eye beside the mesh.

## Shared lessons (Princess Explorer and Captain Adventure)
- Don't scale hidden InstancedMesh slots to 0. Park them at y=-100, or a near-zero scale draws as a slash.
- Use r186 `PCFShadowMap`. `PCFSoftShadowMap` was removed and logs a warning.
- Cache a procedural CanvasTexture the first time it is built.
- Kingdom cameras sit behind her facing. Camera-relative strafe has to use the camera's right, (-fz, fx), and her facing has to stay on that camera forward or the chase camera turns the same key into a spiral.
- Sir Biscuit is parented to the moat group. Parking the home scene removes that group, so follow has to keep its own reference and put him back on the scene. A test that only checks his local position at home does not show that.

## Graphics skills (2026-12-13)
- Color maps are sRGB. Data maps, including the water normal, get `NoColorSpace` assigned directly because that value is an empty string and a truthy check never stores it.
- Fog hex matches the sky-dome horizon hex. The dome is `toneMapped: false` and `fog: false`, so the horizon does not show a seam. Kingdom entry swaps the hemisphere ground color and restores it on the way home.
- Hidden instanced slots park at y=-100. A near-zero scale draws as a slash. Repeated bank props are one InstancedMesh each, with about ±6% lightness jitter, not a mesh per reed.
- Water is a Phong material with a gray specular, a scrolling normal, and a fresnel foam rim. The three.js Water example re-renders the whole scene, so it stays unused.
- Neutral tone mapping was left off this pass. The live look is ACES, and the skill says to compare shots before changing it.
- Sir Biscuit is the same corgi sculpt in `PE.chars`: long low body, short legs, white muzzle and paws, and tall upright ears. He is not a round orange bear.
