# Code Quality Audit — 2026-11-19

*Is the code easy to read, change and trust? The core is excellent, but some of the code around it has grown too large.*

Commit `2e8e68b` · scope: production code in `frontend/src`, `backend/server` and `api`, its tests, and the build, lint and CI setup · benchmarks: the project's own `docs/DEVELOPMENT_RULES.md` (small, junior-friendly modules; domain logic independent of React), React's guidance on components and hooks, and typescript-eslint `strictTypeChecked` as an outside reference

Security and accessibility have their own reports in this folder. An earlier structural review is in [docs/audits/CODE_AUDIT_2026-10-08.md](../docs/audits/CODE_AUDIT_2026-10-08.md).

## The short version

**The core logic is clean, but four areas need attention: a large screen component, an overloaded hook, limits defined in two places, and an unchecked gateway.**

The core of the app (SRT parsing, speech grouping and redistribution) is pure, separate from React and network code, and **97–100% covered by tests**. Every check passes with **zero warnings**, **less than 1% of the code is copy-pasted**, and there are no dead files or unused dependencies.

The problems are in a few specific places:

- **One 665-line file draws almost the whole screen.**
- **One hook manages 18 pieces of state** and returns 33 values.
- **Request limits are written in two places** (browser and gateway), and nothing checks that they match.
- **The gateway, which holds the API key, is never type-checked.**
- **One 857 kB JavaScript bundle** gives a Lighthouse mobile performance score of 73.

## At a glance

| | ID | What's wrong | Where the fix goes |
| --- | --- | --- | --- |
| 🟠 | CQ-01 | One component draws almost the whole screen | Split `App.tsx` |
| 🟠 | CQ-02 | The translator hook manages 18 pieces of state | `useReducer` |
| 🟠 | CQ-03 | The same limits are defined in two places | Named constants + one test |
| 🟠 | CQ-04 | The most sensitive code has the least checking | `checkJs` for the gateway |
| 🟡 | CQ-05 | TypeScript assumes some values are always present | Compiler options, gradually |
| 🟡 | CQ-06 | A performance optimization never takes effect | One stable callback |
| 🟡 | CQ-07 | Small repeated logic | Helpers |
| 🟡 | CQ-08 | A large bundle slows phones down | Lazy loading |
| 🟡 | CQ-09 | The page description still mentions visitors using their own API key | Two-line fix |
| ⚪ | CQ-10 – 12 | Notes on exports, dependency ranges and lint | Optional |

🟠 **Medium**: makes changes risky or slow; worth scheduling. 🟡 **Low**: a tidy-up or a measured improvement. ⚪ **Info**: worth knowing.

## By the numbers

| Check | Result |
| --- | --- |
| Formatting, typecheck, lint | ✅ Pass, 0 warnings (Prettier 3.9.7, strict TypeScript, ESLint 10 with `--max-warnings 0`) |
| Unit tests (Vitest) | ✅ 108 / 108 in 9 files |
| Browser tests (Playwright, mocked provider) | ✅ 18 / 18 workflows (25 s) |
| Build | ✅ Pass, with the existing "chunk > 500 kB" warning |
| Size | 2,755 lines of production TypeScript/TSX + 584 lines of CSS (frontend); 398 lines of gateway JavaScript; 1,367 lines of unit tests; 777 lines of e2e tests |
| Largest files | `App.tsx` 665 · `useTranslator.ts` 369 · `googleTranslate.ts` 291 · `ReviewerGuide.tsx` 246 · `CueRow.tsx` 220 |
| Copy-paste (jscpd 5.4.3, ≥ 40 tokens) | 7 clones, 51 lines (**0.98%**), almost all in tests |
| Unused code (knip 6.46.1) | 0 unused files or dependencies; 6 exports used only inside their own module (CQ-10) |
| Unit-test coverage | Lines **74.5%**, branches 58.8%, functions 64.3% |
| Lighthouse, live site | Performance **73** mobile / 100 desktop; Best Practices 96 / 96 |

**Where the coverage is:**

| Area | Line coverage | |
| --- | --- | --- |
| `core/srt`, `core/subtitles` | 97–100% | ✅ Parsing, markup, grouping, distribution |
| `services/translation` | 91% | ✅ Provider validation and batching |
| `features/translator/job.ts` | 98% | ✅ |
| `CueRow.tsx` | 95% | ✅ |
| `backend/server/vercelAdapter.mjs` | 100% | ✅ |
| `backend/server/translationGateway.mjs` | 83% | 🟡 |
| `features/translator/useTranslator.ts` | 67% (branches 43%) | 🟡 Download, restart and confirm paths untested |
| `App.tsx`, `VirtualCueList.tsx`, `ReviewerGuide.tsx` | 0% unit | ⚪ Covered only by the 18 browser tests |
| `backend/server/index.mjs` (local dev server) | 0% | 🟡 |

---

## 🟠 CQ-01 — One component draws almost the whole screen

**Main point: the `Translator` component in `App.tsx` is about 570 lines long and renders nearly everything on the page.**

`Translator` (`App.tsx:72-645`) renders the header, the About dialog, the file picker, three settings fields, the cost card, the job summary, the action buttons, the preview header, three banners, the empty state, the cue list and the floating "Scroll to current block" button. It also handles the guide's hash routing, the "leave page?" guard and 16 theme CSS variables.

**Why it matters:** the project's rules ask for small, junior-friendly modules, and this file is the furthest from that. A reviewer can't look at one part in isolation, and none of it can be unit-tested (0% coverage).

**Fix:** split it along the boundaries already visible on screen: `AppHeader`, `AboutModal`, `TranslationSettings`, `CostEstimateCard`, `JobSummary`, `PreviewPane`, and a `useHashView()` hook for the guide routing. Behaviour stays the same, and the 18 browser tests protect the refactor.

## 🟠 CQ-02 — The translator hook manages 18 pieces of state

**Main point: `useTranslator` holds 18 `useState` values and 6 refs, and returns 33 separate values.**

The job's lifecycle (`status`, `activeIds`, `startedAt`, `finishedAt`, `apiCalls`, `retryAt`, `cueErrors`, `error`) is updated from `resetOutput()`, from the body and `finally` block of `start()`, and from five job callbacks. Following one translation from start to finish means jumping between all of them. Memoization is also inconsistent: `saveEdit` and `loadLanguages` are memoized, while `start`, `restart`, `download` and `loadFile` are recreated on every render.

**Fix:** move the job lifecycle into a `useReducer` with named actions (`started`, `batchActive`, `batchCompleted`, `batchFailed`, `cooldown`, `finished`, `reset`). A pure reducer can be tested without React, which would cover most of the 43% of branches still untested. Return grouped objects (`file`, `settings`, `job`, `actions`) instead of 33 flat values.

## 🟠 CQ-03 — The same limits are defined in two places

**Main point: the browser and the gateway each keep their own copy of the request limits, and nothing checks that the copies match.**

Suppose someone raises "128 strings per request" to 200 in the browser code but forgets the gateway. Every large batch then fails in production, while the tests on both sides still pass, because each side only tests itself.

| Limit | Defined in |
| --- | --- |
| Max strings per request: `128` (written as a bare number) | `translationGateway.mjs:141`, `googleTranslate.ts:243`, `batches.ts:58`, `batches.ts:70` |
| TLLM input cap: `30_000` | `MAX_TLLM_INPUT_CHARACTERS`, declared separately in `translationGateway.mjs:5` and `googleTranslate.ts:16` |
| Language-code pattern `^[a-zA-Z-]{2,20}$` | `translationGateway.mjs:138`, `googleTranslate.ts:218` |
| Retry-after cap `120` s and default `60` s | `translationGateway.mjs:6,64`, `googleTranslate.ts:69,169` |
| Preferred batch size `5000` (bare number) | `batches.ts:71` (the same number as `MAX_GROUP_CHARACTERS` in `groups.ts`, but a different concept) |

**Fix:** give each value a named constant on each side, and add one Vitest test that imports both modules and asserts the values match. The test setup already loads `backend/server/*.test.mjs`. A shared module would also work, but it would cross the `frontend/`/`backend/` boundary that AGENTS.md asks the project to keep.

## 🟠 CQ-04 — The most sensitive code has the least checking

**Main point: the gateway holds the API key and enforces the limits, but TypeScript never checks it.**

`tsconfig.json` covers only `frontend/src`, `frontend/e2e` and the root config files. The gateway (`backend/server/*.mjs`, `api/**/*.mjs`) and `scripts/*.mjs` are plain JavaScript with no JSDoc types and no `// @ts-check`. Turning on a strict check reports **37 errors**. Almost all are implicit `any`. One is a real but harmless bug: `index.mjs:41` passes a possibly-undefined `request.url` to `new URL`. The local server `index.mjs` has no tests at all.

**Fix:** add a `backend/tsconfig.json` (`allowJs`, `checkJs`, `strict`, `noEmit`, `types: ["node"]`) and run it as part of `npm run typecheck`. Add JSDoc types for the request and response shapes and for `GatewayError`. Move the routing in `index.mjs` into a testable function, as the Vercel adapter already does.

## 🟡 CQ-05 — TypeScript assumes some values are always present

**Main point: with `noUncheckedIndexedAccess` off, TypeScript types `translations[cue.id]` as always present, even though it often isn't.**

The code checks those lookups for `undefined` correctly, but the strict linter calls 9 of those checks "unnecessary". That shows the type system can't see the real situation. Turning the option on reports 104 errors, so adopt it gradually, starting by typing the cue maps as `Record<string, string | undefined>`.

Smaller items:

- The `GoogleTranslate` constructor accepts `TranslationModel | string` (`googleTranslate.ts:118`). That is effectively just `string`, and unknown values silently become `'nmt'`. Accept only `TranslationModel`.
- 5 non-null assertions in production code (`job.ts:80,90,97`, `groups.ts:61`, `main.tsx:6`) are safe by construction today. A comment or a guard would explain why.
- The other strict-lint findings (17 `no-confusing-void-expression`, 16 `restrict-template-expressions` on `${number}px`) are style preferences and aren't worth adopting.

## 🟡 CQ-06 — A performance optimization never takes effect

**Main point: `CueRow` is wrapped in `memo`, but it still re-renders every time, because it receives a new callback on every render.**

`VirtualCueList.tsx:102-109` creates a fresh `onEditingChange` function for each row on every render. As a result, every translation progress update re-renders every mounted row (the visible rows plus 8 extra on each side), and each re-render runs `quality()` and the grapheme segmentation again. This wasn't timed, so it's an observation from the code rather than a measured slowdown.

**Fix:** pass one stable `useCallback((index, editing) => …)` plus the row index, or keep editing state by cue ID in `useTranslator`.

## 🟡 CQ-07 — Small repeated logic worth tidying

**Main point: a few patterns are written two or three times where one shared helper would do.**

- The bracket/music regular expression `/\[[^\]]*\]|([♪♫])[^♪♫]*\1/gu` appears three times in `groups.ts` (lines 41, 51 and 109). Make it a named constant.
- The status label and the Tag colour are each computed by their own five-level ternary over the same conditions (`CueRow.tsx:63-71` and `111-122`). The job Tag in `App.tsx:459-465` uses another one. A single `status → {label, color}` map reads more easily.
- `estimate` and `remainingEstimate` repeat the same try/catch wrapper (`useTranslator.ts:170-201`).
- `failureMessage()` repeats the "access denied" and "invalid request" sentences in its fallback branch (`googleTranslate.ts:88-95`).

## 🟡 CQ-08 — A large bundle slows phones down

**Main point: all of the app's JavaScript ships as a single 857 kB file, so mobile start-up is slow.**

The build emits one `index-*.js` of 856.6 kB (276.4 kB gzipped) and warns about it on every build. On the live site, Lighthouse mobile scores Performance **73**, with a Total Blocking Time of 1,300 ms, a Speed Index of 3.8 s and about 153 KiB of unused JavaScript. Desktop scores 100.

**Fix:** lazy-load `ReviewerGuide` with `React.lazy`. Then inspect the bundle with a visualizer before deciding on manual chunks; Ant Design is the likely bulk. Once a size budget is chosen, set `build.chunkSizeWarningLimit` to it, so the warning means something again.

## 🟡 CQ-09 — The page description still mentions visitors using their own API key

**Main point: search results and link previews still say visitors "use their own Google Cloud Translation key", a feature that was removed.**

`frontend/index.html` still says "Translate SRT subtitles with your own Google Cloud Translation key". Visitor keys were removed under ADR-004. The page also has no favicon, so every visit logs a `404 /favicon.ico` error in the console, which Lighthouse Best Practices flags.

**Fix:** update the description to match the README, and add a small SVG favicon based on the "S" brand mark.

## ⚪ CQ-10 · 11 · 12 — Notes

- **Exports only used internally (CQ-10).** knip lists `validTranslationRequest` and `MAX_TLLM_INPUT_CHARACTERS` (`translationGateway.mjs`), `serializeRuns` and the `Mark` type (`markup.ts`), `MAX_GROUP_CHARACTERS` (`groups.ts`), and `USD_PER_MILLION`, `TLLM_USD_PER_MILLION` and the `PreparedGroup` type (`batches.ts`). They are all used inside their own modules, so this isn't dead code. Drop the `export` keyword, or put them to use in CQ-03's matching test.
- **Dependency ranges (CQ-11).** Every dependency is pinned exactly except `@tanstack/react-virtual` (`^3.14.13`). The lockfile still pins it, but make it exact for consistency. Dependency updates are manual today; see SEC-04 in the [security audit](SECURITY_AUDIT_2026-11-19.md).
- **Lint setup (CQ-12).** ESLint uses only the `recommended` rule sets. Two type-aware rules, `no-floating-promises` and `no-misused-promises`, would enforce what the code already does by hand (`void app.start()`); enable those two rather than the whole strict set. `eslint-plugin-jsx-a11y` found 0 issues in a one-off run, but it supports ESLint only up to version 9. Browser-level axe checks fit this project better.

---

## What's already good

- **Clean layers.** `core/` imports neither React, Ant Design nor `fetch`. Providers sit behind a `TranslationProvider` interface. The root `api/` files are 19-line adapters over one shared gateway.
- **Untrusted data is checked at every entry point.** SRT files, gateway responses and provider output are all validated before they reach state, and malformed output can never enable the download.
- **Cancellation is handled carefully.** `AbortController` is used throughout, and `mounted`, `fileRevision` and `jobAbort` checks stop late results from landing in a newer job.
- **Comments explain why, not what.** Examples include the virtualizer note about the React Compiler, the reduced-motion token note and the overscroll note.
- **The tests describe behaviour.** The browser tests cover failure, retry, cooldown and cancellation, and none of the tests contact a paid API.

## What to do next

1. **CQ-03 + CQ-04:** named limits, a matching test and gateway type checking. These are small changes that protect the security-sensitive code.
2. **CQ-09:** a two-line fix that users will see.
3. **CQ-01, then CQ-02:** refactors with no change in behaviour, one component at a time, running `npm run check` and the browser tests after each step.
4. **CQ-06 + CQ-08:** start by measuring with the React Profiler and a bundle visualizer.

## How this audit was done

The project's own commands gave the baseline: `npm run format:check`, `npm run check` (typecheck, lint, unit tests, build, documentation links) and `npm run test:e2e`.

Additional tools ran from a temporary folder, so `package.json` is unchanged:

- knip and jscpd for unused and duplicated code;
- `@vitest/coverage-v8` 5.0.1 for coverage (temporarily linked into `node_modules`, then removed);
- a one-off typescript-eslint `strictTypeChecked` run;
- `tsc` with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `noPropertyAccessFromIndexSignature`;
- a strict `checkJs` run over the gateway;
- Lighthouse 13.6.0 against the live site.
