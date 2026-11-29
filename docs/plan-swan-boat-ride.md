# The swan boat ride

Plan only. This document does not change the game. It is the map for a later build, written against live `main` at `78c29ea7` (Frostmere round 1, PR #13).

The river from `docs/plan-world-river.md` is already in the game. The swan already rides a ribbon from Frost Lock to Cove Lock. This plan changes how that ride feels. It does not add a coin faucet or a new boat price.

## John's answers (2026-11-29)

These six points are decided. They are not still open.

1. The chase camera runs only while she is on the boat. Stepping off restores the walk camera at once. It does not linger after she docks.
2. Cove Lock stays a mix of math and reading. Frost Lock stays reading.
3. Coral Cove gets a small basin she can circle in the boat. That basin is the door. The kingdom beyond it is a separate world, planned in `docs/plan-coral-cove.md`, and this ride does not load it.
4. A full set of lilies writes one Kingdom Passport line and adds 0 coins. Ribbons and letters stay in the silent count. Nothing on the water pays.
5. Cruise speed is about 1.5 times today's crawl. She still cannot skip a closed lock.
6. In the White Channel she can turn the boat around and ride home through the Aurora Gate. The dock is for getting out. It is not the only way back.

## Public sources

The build uses the public sources John approved. They are part of the ride, not a later idea.

- **Arcade and racing builder approach.** The camera sits behind the swan and catches up with a short lag. The field of view opens a little as she reaches cruise, then closes when she slows. Rocks and logs read against the water. Lilies, ribbons, and letters spin and pop when she takes them. Art is original. No borrowed characters, logos, boats, or courses.
- **CC0, vendored and credited.** Poly Haven coral gravel on the basin bank and mossy rock on the hazards, where a photo texture beats a flat color. ambientCG rock, wood, and ice already in `assets/frost/` stay available for stone and timber. Kenney and Quaternius are for props and animals only when a pack beats an original sculpt without breaking the draw-call budget. The swan stays an original sculpt. Smithsonian Open Access and NASA 3D are not used on this ride. The three.js water example is the reference for a moving surface, not a second full-scene render. Each file is listed in `CREDITS.md`.
- **Reference photos.** Each round is compared with real swan boats on park lakes, canal locks, and coral lagoons. The biggest gap is fixed before the next pass.
- **RPG Tutor harness, from the v3.4.3 lessons.** An automated sweep checks spawn, landmark, lock, and dock cameras so no mesh sits within about 0.6 m of the lens, checks that her body does not overlap those props, drives her with real keypresses and a real touch on the joystick, and records draw calls against the budget. The game canvas keeps `touch-action: none` so an iPad drag does not cancel the touch.

## What she does today

The boat is an offset on a fixed centerline. W and up move her along the ribbon. Z and down move her back. A, S, and the arrows slide her across the lane. D does nothing. Speed is one steady crawl. The camera is the walking camera. A closed lock stops her and opens three ISEE questions for 20 coins once. A rock nudges her aside. She cannot leave the water, and she cannot walk the bed.

That slide does not feel like a ride. The next build keeps the same keys and makes the minute on the water feel like a short arcade cruise: a chase camera, a little speed, steering around things, and floating finds that pay nothing.

## The feel

Borrowed from a forward-camera racer, cut down for a child.

| Piece | Plan |
| --- | --- |
| Chase camera | Behind and a little above the swan, looking along her heading, with a short lag. A bit wider than the walk view. Only while she is on the boat. The moment she steps off, the walk camera is back. |
| Steering | Same keys as today: W forward, Z back, A left, S right, arrows, joystick. A and S turn her inside the lane. She cannot beach. D stays unused. |
| Speed | She eases up to 1.5 times today’s crawl, then coasts. The camera sits a little farther back while she is moving. No boost. A closed lock still stops her cold. She cannot steer through it. |
| Obstacles | A few instanced rocks and logs in the lane. A hit slows her and pushes her back. No coin loss. |
| Finds | Lilies, ribbons, and letters, spinning just above the water. They add **0** coins. A full set of lilies writes one Kingdom Passport line. Ribbons and letters stay a silent count. |
| Lock | The boat holds at the gate. Exactly 3 questions. A miss opens teach-it and one practice question that pays 0. Then 20 coins once, and the lock stays open. |

The swan’s own mesh is never faded. The Frostmere fade that hides a mesh near the camera also hid a boat she was sitting in. Skip the ride mesh. Pines and banks between the camera and the swan drop out of the way. Do not shrink them to a near-zero scale. That draws a slash across the picture.

Indoors, this camera does not run. Cabin and castle shots stay at head height, with both people on the far side of the room.

## The water

The lane is already about **6.8** across, half-width 3.4, from Frost Lock to Cove Lock. The moat stays the harbor. This pass widens the bends she actually steers, and it keeps the bed cut so she cannot walk it.

| Piece | Plan |
| --- | --- |
| Lane | Stay near 6.8 across on the straight. Open the bends so the turn radius stays about 8 or more. |
| Depth | Bed about 0.7 below the bank. Water sits in the cut. |
| Bridges | North Lawn, Lantern, Garden Path, Meadow. The underside clears **2.8**. Rise about 1/6 of the span. Foot traffic uses ramps, not steps. The drawbridge still rises only while she is in the boat, then stays down. |
| Locks | Frost Lock near `(-23, -29)`. Cove Lock near `(8, 46)`. Each is a short chamber and a gentle ramp, not a water simulation. |

Upstream of Frost Lock the channel continues to the Aurora Gate at about `(-46, -52)`. Past that arch she is in Frostmere, in the White Channel, still in the boat, with the short lane and the dock that already exist. She can turn around in that channel and ride back out through the arch to the home river. The dock is where she gets out to walk. The frozen creek on foot is not a second boat lane. While that world is loaded, home station prompts stay hidden and E does not open a home station.

Downstream of Cove Lock the channel opens into a small basin around `(2, 64)`. She can circle it. A sign and a dock sit on the bank. No swimming and no new quiz on this ride. The old far-water ribbon must not draw a second river beside the basin. Later, that same basin is the door into the Coral Cove kingdom (`docs/plan-coral-cove.md`): on foot or by boat she presses E at the dock, the home world unloads, and the cove scene loads. This ride only builds the water she circles. It does not load that scene.

North is upstream. South is downstream. The route sketch is `docs/mockups/swan-route-map.png`.

## The lock card

Frost Lock stays a reading set. Cove Lock stays a mix of math and reading. Each set is exactly 3 questions from the current ISEE Primary 3 bank. The card names the lock, shows “question 2 of 3”, and says “20 coins once, then the lock stays open.” A short purse does not open the lock and does not ask the questions again. A direct commit still charges 20. There is no second charge.

The Aurora Gate is not this card. It stays 40 coins once, already saved on the visit. The sample card is `docs/mockups/swan-lock-question.jpg`. The chase view is `docs/mockups/swan-chase-view.jpg`.

## Coins

No new way to earn.

- Question pay stays +8 on the first try, +4 on the second, and +4 for a streak of three.
- Practice pays 0.
- Mini-games stay capped at 10 a game and 30 a day.
- Swan boats stay 30, once. That purchase is still the ticket. There is no new boat price.
- Frost Lock and Cove Lock stay 20 once each.
- The Aurora Gate stays 40 once.
- Ride finds add 0 coins. A full lily set writes one passport line and still pays nothing.

## Save

Old saves keep every coin, hat, quest, and purchase. New data is optional.

- `state.v54` already holds `frost` and `cove`. Do not add a second lock flag.
- Ride finds sit on optional `state.v54.finds`. Missing means zero. The count never pays. When every lily on the route is in that count, one passport line is written. Ribbons and letters do not write a line.
- `state.v55` still says which world she is in. Frostmere coordinates are never applied on the home lawn.
- Do not write a new block into a save that never loads this build.

## Tablet

One river ribbon. Rocks, logs, and finds are instanced. The shadow map stays on her. Outdoor draw calls stay in the band already used, about 380 to 400, and the cabin stays under 310. If a frame falls behind, cut far trees first. Do not cut the swan, the lock gates, or the chase camera.

The phone pixel-ratio cap stays. Headless frames-per-second is not the tablet number.

## Tests

- W, Z, A, S, and the arrows still steer. D does nothing. The joystick matches the keys.
- She cannot leave the water. A rock slows her and does not take coins. One lily adds 0 coins. The last lily in the set writes the passport line and still adds 0 coins.
- On foot the drawbridge stays down. In the boat it still lifts, then stays down.
- She passes under a bridge at 2.8 and does not pass under a bridge left at the old 1.1 arch.
- A closed lock stops her. Three questions, a miss opens teach-it and one practice with coins unchanged, then −20, and a reload stays open. Short on coins does not open the lock.
- The chase camera is on only while she is on the boat. Stepping off restores the walk camera in the same moment. The swan mesh stays visible.
- Entering Frostmere by boat hides home prompts. Leaving restores them. In the White Channel she can turn around and ride home. The dock still boards and leaves with E.
- Past Cove Lock she can circle a small basin. A sign and a dock are on the bank. That basin does not load the Coral Cove kingdom.
- A current save keeps coins, the sun hat, the swan purchase, both locks, and the Frostmere passport.

## Phases

Each phase is playable on its own. Do not merge a gameplay phase unless asked.

1. **This plan.** No gameplay.
2. **Open the bends and confirm the bridges.** The boat still uses today’s slide. Risk: a wider cut eats the garden path.
3. **Chase camera and the short speed-up.** Risk: the occluder fade hides the swan, or the walk camera never returns.
4. **Rocks, logs, and 0-coin finds.** A full lily set writes the passport line. Risk: a find that pays, or a ribbon that stamps the passport.
5. **Lock card polish only if the current card does not match the mockup.** The price and the question count do not change.
6. **Upstream through the Aurora Gate into the White Channel, and downstream into the circle basin.** She can turn around in the channel and ride home. The basin is the later door into Coral Cove and does not load that world. Risk: home prompts appear in Frostmere, the boat cannot turn in the channel, or a second river draws beside the basin.

## Sketches

![Chase view behind the swan](mockups/swan-chase-view.jpg)

![Frost Lock question card](mockups/swan-lock-question.jpg)

![Route from Frostmere to Coral Cove](mockups/swan-route-map.png)
