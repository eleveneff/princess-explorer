# NEXT — Tennis match

Branch `cursor/tennis-match-ff01`. Draft PR only. Do not merge.

Read `docs/LESSONS.md` before the next round and append one dated line per new lesson.

## This round

- `tennis.js` upgrades the existing Tennis Rally (`window.PETennis`, id `tennis`). It does not add a second game. The court, walk keys, swing, star goals, and coin cap stay. Scoring is now a short match: first to 2 games, with love, 15, 30, 40, deuce, and advantage.
- Opponents rotate one per match: Lila (princess friend), Pip (bunny), and Fern (fox). `state.tennisOpp` stores the index and is optional.
- A let pauses the point. Lost points keep a short cause and show on the match card. Opponent misses are rate-limited.

## Left for later

- The classic arcade tennis button still uses the older 2D rally. Leave it unless John asks for the same scoring there.
