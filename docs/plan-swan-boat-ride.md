# The swan boat ride

Plan only. This document does not change the game. It is the map for a later build, written against live `main` at `78c29ea7` (Frostmere round 1, PR #13).

The river from `docs/plan-world-river.md` is already in the game. The swan already rides a ribbon from Frost Lock to Cove Lock. This plan changes how that ride feels. It does not add a coin faucet, a new boat price, or a new kingdom.

## What she does today

The boat is an offset on a fixed centerline. W and up move her along the ribbon. Z and down move her back. A, S, and the arrows slide her across the lane. D does nothing. Speed is one steady crawl. The camera is the walking camera. A closed lock stops her and opens three ISEE questions for 20 coins once. A rock nudges her aside. She cannot leave the water, and she cannot walk the bed.

That slide does not feel like a ride. The next build keeps the same keys and makes the minute on the water feel like a short arcade cruise: a chase camera, a little speed, steering around things, and floating finds that pay nothing.

## The feel

Borrowed from a forward-camera racer, cut down for a child.

| Piece | Plan |
| --- | --- |
| Chase camera | Behind and a little above the swan, looking along her heading, with a short lag. A bit wider than the walk view. Only while she is in the boat. Docking restores the walk camera. |
| Steering | Same keys as today: W forward, Z back, A left, S right, arrows, joystick. A and S turn her inside the lane. She cannot beach. D stays unused. |
| Speed | She eases up to about one and a half times today’s crawl, then coasts. The camera sits a little farther back while she is moving. No boost. A closed lock still stops her cold. |
| Obstacles | A few instanced rocks and logs in the lane. A hit slows her and pushes her back. No coin loss. |
| Finds | Lilies, ribbons, and letters, spinning just above the water. They count as ride finds. They add **0** coins. |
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

Upstream of Frost Lock the channel continues to the Aurora Gate at about `(-46, -52)`. Past that arch she is in Frostmere, in the White Channel, still in the boat, with the short lane and the dock that already exist. The frozen creek on foot is not a second boat lane. While that world is loaded, home station prompts stay hidden and E does not open a home station.

Downstream of Cove Lock the channel continues to the Coral Cove mouth around `(2, 64)`. The cove stays a sign and a dock. No swimming, no new quiz, no coins. The old far-water ribbon must not draw a second river beside it.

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
- Ride finds add 0 coins.

## Save

Old saves keep every coin, hat, quest, and purchase. New data is optional.

- `state.v54` already holds `frost` and `cove`. Do not add a second lock flag.
- A ride-find count, if John wants one, is an optional `state.v54.finds`. Missing means zero. It never pays.
- `state.v55` still says which world she is in. Frostmere coordinates are never applied on the home lawn.
- Do not write a new block into a save that never loads this build.

## Tablet

One river ribbon. Rocks, logs, and finds are instanced. The shadow map stays on her. Outdoor draw calls stay in the band already used, about 380 to 400, and the cabin stays under 310. If a frame falls behind, cut far trees first. Do not cut the swan, the lock gates, or the chase camera.

The phone pixel-ratio cap stays. Headless frames-per-second is not the tablet number.

## Tests

- W, Z, A, S, and the arrows still steer. D does nothing. The joystick matches the keys.
- She cannot leave the water. A rock slows her and does not take coins. A lily adds 0 coins.
- On foot the drawbridge stays down. In the boat it still lifts, then stays down.
- She passes under a bridge at 2.8 and does not pass under a bridge left at the old 1.1 arch.
- A closed lock stops her. Three questions, a miss opens teach-it and one practice with coins unchanged, then −20, and a reload stays open. Short on coins does not open the lock.
- The chase camera is on only while the boat is on. Docking restores the walk camera. The swan mesh stays visible.
- Entering Frostmere by boat hides home prompts. Leaving restores them. The White Channel dock still boards and leaves with E.
- The cove mouth shows a sign and a dock and does not load a kingdom.
- A current save keeps coins, the sun hat, the swan purchase, both locks, and the Frostmere passport.

## Phases

Each phase is playable on its own. Do not merge a gameplay phase unless asked.

1. **This plan.** No gameplay.
2. **Open the bends and confirm the bridges.** The boat still uses today’s slide. Risk: a wider cut eats the garden path.
3. **Chase camera and the short speed-up.** Risk: the occluder fade hides the swan, or the walk camera never returns.
4. **Rocks, logs, and 0-coin finds.** Risk: a find that pays.
5. **Lock card polish only if the current card does not match the mockup.** The price and the question count do not change.
6. **Upstream through the Aurora Gate into the White Channel, and downstream to the cove mouth.** Risk: home prompts appear in Frostmere, or a second river draws beside the cove.

## Sketches

![Chase view behind the swan](mockups/swan-chase-view.jpg)

![Frost Lock question card](mockups/swan-lock-question.jpg)

![Route from Frostmere to Coral Cove](mockups/swan-route-map.png)
