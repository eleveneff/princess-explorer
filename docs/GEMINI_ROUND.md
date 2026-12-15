# Round protocol (Princess Explorer)

Mirrors Captain Adventure's. Approved by John, Dec 15, 2026. Applies to every Gemini round and every cloud-agent round on Princess Explorer.

## Where work happens
- Staging repo: https://github.com/eleveneff/princess-explorer-staging (Pages: https://eleveneff.github.io/princess-explorer-staging/).
- **Start from the latest staging `main`** (`git fetch && git checkout -B gemini/<round> origin/main`; cloud agents use `round/<name>`).
- **Push only to that branch** (example: `gemini/v63-swan-cull`). Never push to `main`. Never touch eleveneff/princess-explorer (live).
- Work only on the stream at the top of [docs/QUEUE.md](QUEUE.md). One stream at a time.
- Read [specs/](../specs/) for your stream first: the acceptance tests are written before you code. Your round is done when its spec tests pass.
- Read docs/LESSONS.md before you start; append your lessons after.

## Before you report
1. `npm i --no-save puppeteer-core` (Chrome at /usr/bin/google-chrome or set CHROME_PATH).
2. `npm run check` (tests your working tree).
3. The GitHub Action on your branch runs the same check. It must be green.
4. Report the **SUMMARY block verbatim** (from `===== SUMMARY` to `RESULT:`). No paraphrase, no hand-picked numbers.

## What the check enforces (blocking)
- Static: balanced `<script>` tags, every `<script src>` file exists, `node --check` on every game .js file, version metadata agrees (meta game-version, __GAME_VERSION__, package.json).
- Repo suite (see SUITE in tests/clean-tip-check.mjs): the existing tests/*.mjs that are green on the live game.
- Shared files used by another module (assets/, vendor/, saveport.js, inputreset.js, sfx.js) are unchanged (tests/baselines/shared-assets.json). Saves, coins and prices must not change unless the spec says so.
- Zero HTTP 404s, page errors or console errors at boot and in the castle throne room.
- STAGING badge shows on a staging path and is absent elsewhere.
- Golden screenshots (tests/golden/, seed and clock pinned, 6% tolerance). Blocking only on the reference box (`npm run check:strict`); on CI or your machine drift prints as DRIFT and the reviewer checks it by eye before folding.
- Spec tests marked `accepted` must pass. Open specs report XFAIL/XPASS and do not block.
- Budget: about 400 draws / 300k tris, live loop at 1194x834 pr 0.75 plus one 2732x2048 frame at pr 1.5, shown as OK/OVER on every line. Princess starts near 900k tris today, so tris print OVER until a stream brings them down; the baseline spec blocks anything above 1,000,000 tris or 400 draws.

- Spec checks named `suite.<test>` run tests/<test>.mjs (used for the four tests that are red on live v6.2). Memory checks run Chrome with --enable-precise-memory-info and --js-flags=--expose-gc and read the heap after gc.

## Current round
[ROUND_v63.md](ROUND_v63.md): v6.3, stream order in [QUEUE.md](QUEUE.md).

## AUTO-BOUNCE
A round that fails the check (RESULT: FAIL, or no SUMMARY pasted) is **returned with the raw check output and gets no full review**. Fix it, re-run, and resubmit. Only rounds with RESULT: PASS get a visual review and are folded.

## After a pass: staging to live
Passing pieces are folded into staging `main`. The live site changes only with John's OK: Kiwi opens a PR from a branch to eleveneff/princess-explorer `main` and leaves it **unmerged**; John merges it himself. Nobody changes Pages or deploy settings on the live repo.
