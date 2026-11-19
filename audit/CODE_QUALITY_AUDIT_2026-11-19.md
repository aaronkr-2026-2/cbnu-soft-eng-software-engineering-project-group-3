# Code Quality Audit — 2026-11-19

Audited commit: `2e8e68b` (`main`).

Scope: production code in `frontend/src`, `backend/server` and `api`; their tests; and build, lint and CI configuration. This audit is about maintainability, correctness safeguards and performance. Security and accessibility have their own reports in this folder. An earlier structural review is in [docs/audits/CODE_AUDIT_2026-10-08.md](../docs/audits/CODE_AUDIT_2026-10-08.md).

The benchmarks used are the project's own rules (`docs/DEVELOPMENT_RULES.md`: small, junior-friendly modules; domain logic independent of React), React's guidance on components and hooks, and the typescript-eslint `strictTypeChecked` rule set as an outside reference.

## Result

The codebase is in good health for its size:

- Every project check passes with zero warnings.
- The subtitle domain logic is pure, isolated from React and network code, and well tested (97–100% line coverage).
- Duplication is under 1%.
- No dead files or unused dependencies were found.

The weaknesses are concentrated:

- One 665-line `App.tsx` and a hook that returns 33 values.
- Request limits copied between the browser and the gateway.
- Gateway JavaScript that the compiler never checks.
- A single 857 kB JavaScript bundle that slows mobile start-up.

| Severity | Count | IDs |
| --- | --- | --- |
| Medium | 4 | CQ-01 – CQ-04 |
| Low | 5 | CQ-05 – CQ-09 |
| Info | 3 | CQ-10 – CQ-12 |

## Measurements

| Check | Result |
| --- | --- |
| `npm run format:check` (Prettier 3.9.7) | Pass |
| `npm run typecheck` (strict, `noUnusedLocals`/`Parameters`) | Pass |
| `npm run lint` (ESLint 10, `--max-warnings 0`) | Pass, 0 warnings |
| `npm test` (Vitest) | 108/108 tests in 9 files |
| `npm run test:e2e` (Playwright Chromium, mocked provider) | 18/18 workflows (25 s) |
| `npm run build` | Pass; existing warning: one chunk > 500 kB |
| Size | 2,755 lines of production TypeScript/TSX + 584 lines of CSS (frontend); 398 lines of gateway JavaScript; 1,367 lines of unit tests; 777 lines of e2e tests |
| Largest files | `App.tsx` 665, `useTranslator.ts` 369, `googleTranslate.ts` 291, `ReviewerGuide.tsx` 246, `CueRow.tsx` 220 |
| Duplication (jscpd 5.4.3, ≥ 40 tokens) | 7 clones, 51 lines (0.98%), almost all in tests |
| Unused code (knip 6.46.1) | 0 unused files or dependencies; 6 exports used only inside their own module (CQ-10) |
| Unit coverage (Vitest V8) | Lines 74.5%, branches 58.8%, functions 64.3% (table below) |
| Strict type-aware lint (`strictTypeChecked`, informational) | 56 findings in production code, mostly stylistic (CQ-05) |
| Lighthouse 13.6.0, live site | Performance 73 (mobile) / 100 (desktop); Best Practices 96 / 96 |

| Area | Line coverage | Notes |
| --- | --- | --- |
| `core/srt`, `core/subtitles` | 97–100% | Parsing, markup, grouping, distribution |
| `services/translation` | 91% | Provider validation and batching |
| `features/translator/job.ts` | 98% | |
| `features/translator/useTranslator.ts` | 67% (branches 43%) | Download, restart and confirm paths untested at unit level |
| `CueRow.tsx` | 95% | |
| `App.tsx`, `VirtualCueList.tsx`, `ReviewerGuide.tsx` | 0% unit | Exercised only by the 18 e2e workflows |
| `backend/server/translationGateway.mjs` | 83% | |
| `backend/server/vercelAdapter.mjs` | 100% | |
| `backend/server/index.mjs` (local dev server) | 0% | |

## Findings

### CQ-01 · Medium · `App.tsx` holds one ~570-line component

`Translator` (`App.tsx:72-645`) renders the header, the About dialog, the guide switch, the file picker, three settings fields, the cost-estimate card, the job summary, the action buttons, the preview header, three banners, the empty state, the cue list and the floating follow button. It also owns the hash routing, the `beforeunload` guard and 16 theme CSS variables.

**Why it matters:** the project rule asks for small, junior-friendly modules. Reviewers cannot see a change to one area in isolation, and none of this file can be unit-tested (0% coverage).

**Suggestion:** split along the existing visual boundaries: `AppHeader`, `AboutModal`, `TranslationSettings`, `CostEstimateCard`, `JobSummary`, `PreviewPane`, and a `useHashView()` hook for the guide routing. The behaviour stays the same, and the existing e2e suite guards the refactor.

### CQ-02 · Medium · `useTranslator` has 18 state variables and returns 33 values

`useTranslator.ts` holds 18 `useState` calls and 6 refs. The job lifecycle (`status`, `activeIds`, `startedAt`, `finishedAt`, `apiCalls`, `retryAt`, `cueErrors`, `error`) is updated from `resetOutput()`, from the body and `finally` block of `start()`, and from five job callbacks. Some actions are memoized (`saveEdit`, `loadLanguages`); others (`start`, `restart`, `download`, `loadFile`) are recreated on every render.

**Suggestion:** move the job lifecycle into a `useReducer` with named actions (`started`, `batchActive`, `batchCompleted`, `batchFailed`, `cooldown`, `finished`, `reset`). A pure reducer can be unit-tested without React, which would cover the 43% of branches that are untested today. Return grouped objects (`file`, `settings`, `job`, `actions`) instead of 33 flat values.

### CQ-03 · Medium · Request limits are copied between browser and gateway

| Limit | Copies |
| --- | --- |
| Max strings per request: `128` (unnamed number) | `translationGateway.mjs:141`, `googleTranslate.ts:243`, `batches.ts:58`, `batches.ts:70` |
| TLLM input cap: `30_000` | `MAX_TLLM_INPUT_CHARACTERS`, declared separately in `translationGateway.mjs:5` and `googleTranslate.ts:16` |
| Language-code pattern `^[a-zA-Z-]{2,20}$` | `translationGateway.mjs:138`, `googleTranslate.ts:218` |
| Retry-after cap `120` s and default `60` s | `translationGateway.mjs:6,64`, `googleTranslate.ts:69,169` |
| Preferred batch size `5000` characters (unnamed number) | `batches.ts:71` (same value as `MAX_GROUP_CHARACTERS` in `groups.ts`, but a different concept) |

**Why it matters:** if one side changes and the other does not, the browser may build requests the gateway rejects, or stop enforcing a limit the gateway assumes. Unit tests on either side would still pass.

**Suggestion:** give each value a named constant on each side, and add one Vitest test that imports both modules and asserts the values match. The test setup already loads `backend/server/*.test.mjs`. A shared module would also work, but it crosses the `frontend/`/`backend/` boundary that AGENTS.md asks to keep.

### CQ-04 · Medium · Gateway JavaScript is never type-checked

`tsconfig.json` includes only `frontend/src`, `frontend/e2e` and the root config files. `backend/server/*.mjs`, `api/**/*.mjs` and `scripts/*.mjs` are plain JavaScript with no JSDoc types and no `// @ts-check`. With `allowJs` + `checkJs` + `strict`, `tsc` reports **37 errors**. Almost all are implicit `any`. One is real but harmless: `index.mjs:41` passes a possibly-undefined `request.url` to `new URL`. The local server `index.mjs` has no tests.

**Why it matters:** this is the code that holds the API key and enforces the request limits. Today, only tests stand between a typo and production.

**Suggestion:** add a `backend/tsconfig.json` (`allowJs`, `checkJs`, `strict`, `noEmit`, `types: ["node"]`) and include it in `npm run typecheck`. Add JSDoc types for the request/response shapes and `GatewayError`. Factor `index.mjs`'s routing into a testable function, like the Vercel adapter.

### CQ-05 · Low · Type-safety settings leave gaps

- `noUncheckedIndexedAccess` is off. `translations[cue.id]` is therefore typed as `string`, even though the code correctly checks it for `undefined` in many places. typescript-eslint flags 9 of those checks as "unnecessary", which shows the compiler cannot see the real type. Turning the option on reports 104 errors, so adopt it gradually (`Record<string, string | undefined>` for the cue maps first).
- `GoogleTranslate`'s constructor accepts `TranslationModel | string` (`googleTranslate.ts:118`), which collapses to `string`, and silently maps unknown values to `'nmt'`. Accept only `TranslationModel`.
- 5 non-null assertions in production code (`job.ts:80,90,97`, `groups.ts:61`, `main.tsx:6`). They are safe today by construction, but a short comment or a guard would document why.
- The remaining strict-lint findings (17 `no-confusing-void-expression`, 16 `restrict-template-expressions` on `${number}px`) are style preferences and are not recommended for adoption.

### CQ-06 · Low · `memo(CueRow)` never skips a render

`VirtualCueList.tsx:102-109` creates a new `onEditingChange` closure for every row on every render. `CueRow` is wrapped in `memo`, so this defeats it: each translation progress update re-renders every mounted row (viewport plus 8 rows of overscan on each side). Each re-render runs `quality()` and builds an `Intl.Segmenter` grapheme list. Rendering cost was not measured, so this is a code-level observation rather than a measured slowdown.

**Suggestion:** pass a stable `useCallback((index, editing) => …)` together with the row index, or keep editing state by cue ID in `useTranslator`.

### CQ-07 · Low · Small repeated logic

- The bracket/music span pattern `/\[[^\]]*\]|([♪♫])[^♪♫]*\1/gu` appears three times in `groups.ts` (lines 41, 51, 109). Make it a named constant.
- The status label and Tag colour are each computed by their own five-level ternary over the same conditions (`CueRow.tsx:63-71` and `111-122`). The job Tag label is another nested ternary in `App.tsx:459-465`. A `status → {label, color}` map is easier to read.
- `estimate` and `remainingEstimate` repeat the same try/catch wrapper (`useTranslator.ts:170-201`).
- `failureMessage()` repeats the access-denied and invalid-request sentences for its status fallback (`googleTranslate.ts:88-95`).

### CQ-08 · Low · One 857 kB bundle and a slow mobile start

The build emits a single `index-*.js` of 856.6 kB (276.4 kB gzip) and warns about it on every build. Lighthouse on the live site: mobile Performance 73, Total Blocking Time 1,300 ms, Speed Index 3.8 s, about 153 KiB of unused JavaScript. Desktop scores 100.

**Suggestion:** lazy-load `ReviewerGuide` with `React.lazy`. Then inspect the chunk with a bundle visualizer before deciding on manual chunks; Ant Design is the likely bulk. Set `build.chunkSizeWarningLimit` deliberately once the budget is decided, so the warning means something again.

### CQ-09 · Low · Stale page metadata and a missing favicon

- `frontend/index.html` says "Translate SRT subtitles with your own Google Cloud Translation key". Visitor keys were removed under ADR-004, so search results and link previews describe a product that no longer exists.
- There is no favicon, so every page load logs a `404 /favicon.ico` console error. Lighthouse Best Practices flags it.

**Suggestion:** update the description to match the README, and add a small SVG favicon based on the "S" brand mark.

### CQ-10 · Info · Six exports are only used inside their own module

knip lists `validTranslationRequest` and `MAX_TLLM_INPUT_CHARACTERS` (`translationGateway.mjs`), `serializeRuns` and the `Mark` type (`markup.ts`), `MAX_GROUP_CHARACTERS` (`groups.ts`), and `USD_PER_MILLION`, `TLLM_USD_PER_MILLION` and the `PreparedGroup` type (`batches.ts`). They are used internally, so this is not dead code. Drop the `export` keyword, or use them from CQ-03's parity test.

### CQ-11 · Info · Dependency hygiene

All dependencies are exact-pinned except `@tanstack/react-virtual` (`^3.14.13`). The lockfile still pins it; make it exact for consistency. Dependency updates are manual (no Dependabot or Renovate). SEC-04 in the [security audit](SECURITY_AUDIT_2026-11-19.md) lists the outstanding upgrades.

### CQ-12 · Info · Lint configuration

ESLint uses only the `recommended` sets. Type-aware rules such as `no-floating-promises` and `no-misused-promises` would enforce what the code already does by hand (`void app.start()`). Consider enabling only those two rules, not the whole strict set. `eslint-plugin-jsx-a11y` reported 0 findings in a one-off run, but its peer range stops at ESLint 9, so it cannot be added cleanly. Browser-level axe checks fit better (see the accessibility audit).

## Strengths worth keeping

- **Layering:** `core/` imports neither React, Ant Design nor `fetch`. Providers sit behind the `TranslationProvider` interface. Root `api/` files are 19-line adapters over one shared gateway core.
- **Defensive data handling:** all outside data (SRT files, gateway responses, provider output) is validated before it enters state. Malformed output cannot enable the download.
- **Cancellation and stale-result guards:** `AbortController` is used throughout; the `mounted`, `fileRevision` and `jobAbort` checks prevent late results from landing in a newer job.
- **Comments explain *why*:** for example the virtualizer/React Compiler note, the reduced-motion token note and the overscroll note.
- **Tests:** they describe behaviour, the e2e flows cover failure, retry, cooldown and cancellation, and none of them contact a paid API.

## Recommended order of work

1. CQ-03 and CQ-04 together: named limits, a parity test and gateway type checking. These are small changes that protect the security-sensitive path.
2. CQ-09: two-line fixes with visible user benefit.
3. CQ-01, then CQ-02: refactors with no behaviour change, done one component at a time, with `npm run check` and the e2e suite after each step.
4. CQ-06 and CQ-08 after measuring with the React Profiler and a bundle visualizer.
