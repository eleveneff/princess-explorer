# Princess Explorer

Kid-friendly ISEE Primary 3 practice game (three.js, no build step).

- **Live:** https://eleveneff.github.io/princess-explorer/ (repo eleveneff/princess-explorer). Changes only with John's OK.
- **Staging:** https://eleveneff.github.io/princess-explorer-staging/ (repo eleveneff/princess-explorer-staging). A red **STAGING** badge shows at the top of the screen here only.

## For every round on Princess Explorer (read before you start)
1. Work only on the **ACTIVE** stream at the top of [docs/QUEUE.md](docs/QUEUE.md). One stream at a time.
2. Start from the latest staging `main`: `git fetch origin && git checkout -B round/<name> origin/main`.
3. **Push only to `round/<name>`** (Gemini rounds use `gemini/<name>`). Never push to `main`. Never touch the live repo.
4. Your acceptance tests are already written in [specs/](specs/). Make them pass.
5. Run `npm i --no-save puppeteer-core && npm run check`. The GitHub Action runs the same check on every push and PR.
6. Report the SUMMARY block **verbatim**. A round with `RESULT: FAIL` is auto-bounced with the raw output and gets no review.

Full protocol: [docs/GEMINI_ROUND.md](docs/GEMINI_ROUND.md). Lessons: [docs/LESSONS.md](docs/LESSONS.md) (read before, append after). Team roles: /workspace/shared/team.md on the box.
