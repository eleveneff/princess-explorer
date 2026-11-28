# Frostmere, the Frozen Kingdom

Round 1 of this plan is the build on this branch. Later rounds stay written here and are not built yet.

Frostmere is a separate world. It is not a corner of the home lawn. The home basin at about `(-46, -52)` is only the door.

## The gate

An ice-crystal Aurora Gate stands on the home rim where the river comes in, past Frost Lock. The old “later kingdom” sign reads **Aurora Gate — Frostmere**. A northern-light swirl sits in the arch.

- On foot she walks the bank path onto the gate circle and presses E, or the on-screen E. A fade-and-swirl plays, the scene swaps, and Sir Biscuit comes with her.
- By swan boat, after Frost Lock is open and the swan is owned, she steers into the arch and arrives in the White Channel still in the boat, with a short lane and a dock. Return uses the same arch.
- The Aurora Gate costs 40 coins to unlock, once. That payment is saved, and later trips are free. The prompt reads “Unlock Frostmere: 40 coins”, and a short purse adds “Not enough coins.” Coins never go negative.
- Frost Lock still costs 20 coins once.

Entering Frostmere detaches the home world from the scene (princess, Sir Biscuit, lights, HUD, and shared materials stay). Returning disposes Frostmere geometries, materials, and textures, then puts the home world back at the gate. Both worlds are never in the scene together.

## The basin

Playable radius about 52. Hills, snow-laden instanced pines, a frozen creek, and a blue sky at ground level. It is not a flat white disk.

Named places, with no ice palace:

| Place | Round |
| --- | --- |
| Aurora Gate, White Channel, Glint Basin, Weather Watch, Penguin Shore, Polar Hollow | 1, present as places |
| Mirror Rink | 2, skating |
| Fox Run, Fox Copse | 3, sled hill and animals |
| Aurora Ridge | 4, northern lights |

## The map

The existing map button opens a parchment map. “Look from the sky” inside that screen is the old aerial view. Frostmere has its own map. Home has a matching map that marks the Aurora Gate. A Kingdoms tab lists all 7 neighbors: Frostmere is stamped once she holds the passport, and the other six say “coming soon.” The map shows a crown pin for her, Sir Biscuit, the gate, and the passport stamp. Tapping an area highlights it. It does not teleport.

## Weather Watch

A walk-in instrument cabin on a knoll: windsock, thermometer, vane. The interior may differ from the exterior, the way the castle does.

Princess Aurora Snow is a friend, not a copy of the home princess. Silver-white hair in a crown braid, an ice-blue parka-gown with white fur trim, a snowflake tiara, and mittens, in the rounded natural style. She teaches ISEE Primary 3 earth science: reading clouds, wind and temperature, how NOAA helps people prepare, and the water cycle (mountain snow feeds the river). One short passage, 3 questions, usual pay (+8 first try, +4 after a miss, +4 more for a streak of 3). A miss opens teach-it and one practice question that pays 0. The souvenir is a snowflake Kingdom Passport stamp and costs 0 coins. A weather fact is exposed for a later Daily Three. Aurora and the home princess mention each other.

## Save

Old saves stay whole. New optional `state.v55 = { world: "home" or "frostmere", pos, boat, passport: { frostmere: 0 or 1 } }`. A missing `v55` means home. Frostmere coordinates are never applied on the home lawn.

## Budget and controls

Frostmere ground camera at most 380 draw calls, aerial or map at most 280, cabin interior at most 310. Shadows on her only. The view fades past about 40–48. A winter-castle snow effect must not run in Frostmere.

Controls stay W forward, Z back, A left, S right. D does nothing. Arrows work. The on-screen E matches the E key.

## Later rounds

- Round 2: skating at Mirror Rink. A 3-in-a-row gate pays +20 on plays 1, 5, 9, and so on. The game awards stay inside the existing 10/30 cap. No ticket.
- Round 3: sledding at Fox Run, and animals at Fox Copse.
- Round 4: the aurora on Aurora Ridge, Daily Three weather facts, and a tablet pass.
