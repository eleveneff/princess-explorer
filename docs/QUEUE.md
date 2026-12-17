# Princess Explorer work queue (one stream at a time)

Rule (John, Dec 15, 2026): one work stream per game. Only the **top** stream is ACTIVE. Fold it (or drop it) before the next one starts.

| # | Stream | Status | Spec |
|---|--------|--------|------|
| 1 | v6.3a Swan Boat ride as a standalone scene that frees the kingdom's memory | **READY** (round written Dec 15; handoff waits for John to send) | specs/swan-standalone-v63.json |
| 2 | v6.3b Four tests red on live v6.2, title and heading to 6.3 | queued | specs/suite-green-v63.json, specs/version-v63.json |
| 3 | v6.3c Kingdom triangle diet (898k toward 450k, stretch 300k) | queued | specs/tris-v63.json |
| 4 | Frostmere toboggan, Coral Cove teardown, tennis camera (rest of the Dec 14 plan) | queued | (spec to write before start) |

Round brief: [ROUND_v63.md](ROUND_v63.md). Streams 1-3 together are the v6.3 release; the live site changes only with John's OK.
Pipeline set up Dec 15, 2026 (Kiwi). The baseline guards in specs/princess-pipeline-baseline.json are accepted and block.

## Stream 2 backlog (carried from v6.3a)
- P1 leftover from r4: the down-forward camera ray never sees v63-guide or the pickups, because the ride builder disables raycast on every ride mesh except the named colliders. Add them to colliderNames (or hide ride props within ~2.5 m of the camera) so the dark triangle at u 0.42 and the pink ball at u 0.76 leave the bottom centre of the frame.
