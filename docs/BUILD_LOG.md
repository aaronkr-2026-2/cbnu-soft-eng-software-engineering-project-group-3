# Build log

## 2026-09-17 — React and official Cloud Translation increment

Local branch: `feat/react-official-translate`. Node 24.19.0 / npm 11.17.0. This records local evidence, not remote CI or deployment.

| Command/check                                                            | Outcome                                                                                                                                                                                 |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                                                 | Passed: 306 packages installed; audit reported zero vulnerabilities. npm reported a pending optional fsevents install-script policy warning; no blanket script approval was added.      |
| `npm run check`                                                          | Passed: TypeScript, ESLint with zero warnings, 56 tests across six files, and production build.                                                                                         |
| `npm run format:check`                                                   | Passed.                                                                                                                                                                                 |
| `GITHUB_ACTIONS=true npm run test:e2e`                                   | Passed: four Chromium browser workflows against the production build under the repository subpath; final run 7.6 seconds. Light/dark screenshots inspected in test-results.             |
| `npm run check:build`                                                    | Passed: no legacy endpoint, environment-key marker, key-shaped literal, source maps, or historical HTML in dist. This is a targeted artifact check, not a comprehensive security audit. |
| `git diff --exit-code b64bc59 -- docs/mvp/srt-translator-beta-3.html` | Passed before the file was moved: original MVP unchanged. Local annotated mvp-baseline tag preserves b64bc59.                                                                           |
| `git check-ignore .env .nev` / tracked-file query                        | Both ignored; .env is untracked. No secret file content read.                                                                                                                           |
| `git diff --check`                                                       | Passed.                                                                                                                                                                                 |

Production output: approximately 640 kB JavaScript (208 kB gzip), 6.36 kB CSS. Vite reports its >500 kB chunk warning. Performance/bundle splitting remains open; the warning is not suppressed.

Tests cover historical parser characterization, current SRT round trips and invalid input, markup safety, graphemes/CPS/speaker boundaries, provider request/response validation, retry/timeout/cancellation, exact cue mapping, file-load races, credential clearing, and edit protection. Provider responses and keys in all automated tests are synthetic; tests neither read .env nor call a paid API.

Failures found and corrected during implementation:

- The first browser run used an existing development server with stale Vite dependency optimization (504). Tests now build and launch their own production preview on port 4173.
- Decorative Ant icons changed accessible button names; icons now use aria-hidden.
- Sidebar flex shrinking compressed action buttons. Children now retain their heights and the sidebar scrolls; the browser test checks the primary action height.
- Two new edit-test queries used a Playwright-only option with Testing Library; TypeScript caught it and it was removed.
- ESLint initially omitted Node globals for the new .mjs artifact checker; the configuration now includes that extension.
- The first Pages-subpath run could not load assets because build and preview used different base paths. Vite now uses the same CI base for both; all four browser tests pass with that configuration.

Historical note: the earlier direct-browser key test is superseded by ADR-004. The new local flow is `npm run dev:gateway` plus `npm run dev`, followed by **Check service** in the app. A live gateway/provider result, human translation-quality review, Firefox/Safari/Edge verification, and production deployment remain unproven.

Human walkthrough / external review / retrospective: TBD - human review required.

## 2026-09-18 — Owner-funded NMT/TLLM gateway refactor

`npm run check`, `npm run format:check`, `node --check backend/server/index.mjs`, and `GITHUB_ACTIONS=true npm run test:e2e` passed. Unit tests use mocked gateway responses; browser tests intercept `/api` and do not start the local gateway or read `.env`. No real API key was read and no billable Google request was made. The production gateway host, rate limits, abuse controls, live-provider smoke test, and NMT/TLLM quality benchmark remain pending.

## 2026-09-18 — Live gateway configuration diagnosis

The local server made redacted minimal `Hello.` requests to the official Cloud Translation Basic v2 endpoint. It never printed, committed, or sent `GOOGLE_CLOUD_API_KEY` or the project ID to the browser.

| Check                                                                                                   | Outcome                                                                                                                            |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| NMT translation with the corrected server key restriction                                               | Passed: HTTP 200.                                                                                                                  |
| TLLM translation at `asia-northeast3`                                                                   | Failed: HTTP 400 `Invalid Value`. This location is not a usable configuration for this request.                                    |
| TLLM translation at `us-central1`                                                                       | Passed: HTTP 200.                                                                                                                  |
| Basic v2 language-list request with a full TLLM model resource                                          | Failed: HTTP 400 `Invalid Value`; the gateway now validates the engine but obtains the picker list from the default NMT catalogue. |
| `npm run check` / `npm run format:check` / Node syntax checks / `git diff --check` after the correction | Passed. Production build retains Vite's existing >500 kB chunk warning.                                                            |

This confirms only minimal provider connectivity. It is not real-subtitle quality, cost, rate-limit, security, production-host, or public-deployment evidence.

## 2026-09-18 — Gateway error-category verification

`npm run check` passed: TypeScript, zero-warning ESLint, 57 unit tests, and production build. `npm run format:check` and `node --check backend/server/index.mjs` passed. The build retains its existing >500 kB chunk warning. The full `git diff --check` also reports the separately modified user fixture `examples/demo.srt`; it was not changed as part of the gateway diagnosis.

The gateway now writes only a sanitized Cloud Translation HTTP status/category on upstream failure and returns an allowlisted category to the client. A unit test verifies that arbitrary upstream error text is not echoed. Restarting the local development command is required before this new diagnostic is active.

## 2026-09-18 — Full-file UI responsiveness and quota-category refinement

`npm run check` passed: TypeScript, zero-warning ESLint, 59 unit tests, and production build. `npm run format:check`, Node syntax check, and the scoped diff whitespace check passed. The production build retains its existing >500 kB chunk warning.

Cue rows now skip unchanged React renders, off-screen layout/paint, and repeated active-ID scans; the sequential job yields after each completed batch so the browser can paint progress. This is a responsiveness improvement, not evidence that a 2,000+ cue file can never require a windowed list. The gateway maps Google's daily and per-minute quota wording to separate sanitized categories, but the exact category from the developer's next live failure remains unrecorded.

## 2026-09-18 — Ant Design layout refactor

`npm run check` passed: TypeScript, zero-warning ESLint, 59 Vitest tests, and the production build. `npm run format:check` passed. `npm run test:e2e` passed all four Chromium workflows after permission to bind the local preview port. The production build retains the existing Vite warning for a JavaScript chunk above 500 kB.

The browser shell now uses Ant Design `Layout`, `Header`, `Sider`, and `Content`; cue surfaces use `Card`; and simple control/metadata arrangements use `Flex`. The subtitle-specific row layout and its off-screen containment remain custom because they are not generic application UI. This is automated interaction evidence, not a human visual design review.

## 2026-09-18 — Long-list virtualization

`npm run check` passed: TypeScript, zero-warning ESLint, 59 Vitest tests, and the production build. `npm run format:check` passed. `npm run test:e2e` passed five Chromium workflows, including a 2,500-cue fixture that verifies fewer than 40 cue rows are mounted before and after a jump to the bottom. The production build retains the Vite warning for a JavaScript chunk above 500 kB; the virtual-list dependency increased the output from approximately 729 kB to 756 kB before gzip.

The delayed `content-visibility` rendering strategy was removed because the developer observed blank cards after rapid scrolling. The list now uses measured viewport virtualization through `@tanstack/react-virtual`, retains editing rows outside the normal viewport range, and scrolls to the active cue through the virtualizer. This proves the synthetic 2,500-cue interaction flow, not subjective translation-job responsiveness on the developer's full local subtitle file.

## 2026-09-18 — Compact sticky translator controls and clearer NMT estimate

`npm run check` passed: TypeScript, zero-warning ESLint, 59 Vitest tests, and the production build. `npm run format:check` passed. `npm run test:e2e` passed five Chromium workflows. The browser test verifies the 20 px gap on Ant Design's actual control wrapper, the stationary sidebar action group, the sticky content heading, and the plain-language NMT total-cost explanation. The production build retains Vite's JavaScript-chunk warning above 500 kB.

The outer `Sider` was previously given a flex gap even though Ant Design renders the supplied controls inside `.ant-layout-sider-children`; moving the flex layout to that wrapper makes the requested vertical rhythm effective. The first bottom-region attempt overlaid the configuration controls; the final layout separates scrollable controls from the stationary action group. Header/content padding was reduced, and the preview heading and column labels are now sticky. This is browser interaction/CSS evidence; visual review at the developer's preferred screen size remains pending.

## 2026-09-18 — Wider cue cards and scrollable cost explanation

`npm run check` passed: TypeScript, zero-warning ESLint, 59 Vitest tests, and the production build. `npm run format:check` passed. `npm run test:e2e` passed five Chromium workflows. The browser test confirms that the estimate is in the sidebar controls rather than the stationary action panel and that cue rows have no left border.

Moved the cost card and estimate error into the scrollable configuration area, added 36 px bottom padding there, and removed the action-panel shadow. The content pane now has 6 px side padding; the cue-row vertical rail and its left inset are removed so cards use the available width. A loaded-file screenshot was visually inspected. This is visual/browser evidence at the test viewport, not a substitute for review on every target screen size.

## 2026-09-18 — Compact help controls and header

`npm run check` passed: TypeScript, zero-warning ESLint, 59 Vitest tests, and the production build. `npm run test:e2e` passed five Chromium workflows. The browser test opens the header help modal and the service-check help popover before running the normal upload-to-download flow.

The 52 px header removes the marketing subtitle and mode label, using compact theme, help, and GitHub controls. The sidebar now begins with `Select your English subtitle`; the verbose service-card help paragraph is replaced by a question-mark popover. A generated loaded-file screenshot was visually inspected. The build retains Vite's existing JavaScript-chunk warning above 500 kB.

## 2026-09-18 — Theme cue and compact help surfaces

`npm run check` passed: TypeScript, zero-warning ESLint, 59 Vitest tests, and the production build. `npm run format:check` passed. `npm run test:e2e` passed five Chromium workflows, including assertions that the help modal has no Cancel button and that the service help content is bounded to 210 px. The production build retains Vite's existing JavaScript-chunk warning above 500 kB.

The theme switch now shows sun/moon visual cues and a tooltip describing the next theme. The workflow modal uses one explicit `OK` button. The service-check popover keeps the same explanation in a compact, controlled reading width.

## 2026-10-01 — Joined-speech revision publication check

The current joined-speech and approximate-redistribution revision passed `npm run check`: TypeScript, zero-warning ESLint, 83 Vitest tests, and the production build. `npm run format:check` passed after formatting the changed application and test files. `npm run test:e2e` passed all 10 mocked Chromium workflows, including joined NMT/TLLM payloads, fixed-cue download conservation, group-specific failures, retries, cancellation, theme/reset behavior, long-list virtualization, and the mobile scroll container. Automated tests intercepted provider requests and made no paid Google call.

Verification found and corrected stale expectations before publication: the demo fixture now contains 43 cues; a jsdom test now reads it from the repository path; protected leading annotations retain the space after a speaker hyphen; browser payload assertions include the complete `source`, `target`, and `format` contract; per-cue group errors expect four affected cards; and downloaded-text conservation parses cue text instead of comparing through SRT metadata. The production build is approximately 826 kB JavaScript (266 kB gzip) and retains Vite's existing chunk-size warning. Live grouped translation quality, additional target browsers, the production gateway, and remote deployment behavior remain unverified.

## 2026-10-01 — Upload filename and quota-cooldown fix

Branch: `fix/upload-name-and-quota-cooldown`. GitHub issue: #2 with the user-supplied bug screenshot. Automated provider requests were mocked; no `.env` value was read and no paid Google call was made.

| Command/check                   | Outcome                                                                                                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                 | Passed: TypeScript, zero-warning ESLint, 84 Vitest tests across seven files, and production build.                                                                                          |
| `npm run format:check`          | Passed.                                                                                                                                                                                     |
| `node --check backend/server/index.mjs` | Passed.                                                                                                                                                                                     |
| `npm run check:build`           | Passed: no legacy endpoint, environment-key marker, key-shaped literal, source maps, or historical HTML in `dist`.                                                                          |
| `npm run test:e2e`              | Passed all 12 mocked Chromium workflows in 9.4 seconds. New coverage verifies the long filename's rendered bounds/full-name tooltip and the visible quota cooldown before same-batch retry. |
| `git diff --check`              | Passed before the task commit.                                                                                                                                                              |

The gateway now treats only its sanitized per-minute `rate_limited` category as a long cooldown retry, forwards a usable numeric `Retry-After` with a 120-second cap, and defaults to 60 seconds. The client keeps the existing three-attempt ceiling and lets cancellation interrupt the wait. Successful batches are not artificially delayed. Long upload names stay inside Ant Design's actual drag container and expose the full value in a tooltip.

The production build is approximately 827 kB JavaScript (267 kB gzip) and retains the existing >500 kB chunk warning. The observed live account's quota configuration, other same-project traffic, a paid full-file rerun, additional browsers, production allowance/abuse controls, and external human review remain unverified.

## 2026-10-08 — Vercel translation gateway adapters

Branch: `feat/vercel-translation-gateway`. The existing Vercel frontend returned HTTP 200 while its language route returned Vercel `404 NOT_FOUND` before this change. Automated provider requests were mocked; no `.env` value was read and no paid Google call was made.

| Command/check | Outcome |
| --- | --- |
| `npm run format:check` | Passed. |
| `npm run check` | Passed: TypeScript, zero-warning ESLint, 94 Vitest tests across nine files, and the production build. |
| Node syntax checks | Passed for the local adapter, shared gateway core, Vercel adapter, and both Function entry points. |
| `npm run check:build` | Passed: no legacy endpoint, environment-key marker, key-shaped literal, source maps, or historical HTML in `dist`. |
| `npm run test:e2e` | Passed all 12 mocked Chromium workflows in 12.0 seconds. The first sandboxed attempt could not bind localhost; the permitted rerun passed. |
| `git diff --check` | Passed before the task commit. |

The Vite client now builds at the Vercel root and calls same-origin Function routes. Local Node and Vercel adapters share the same request validation, Cloud Translation model selection, safe error mapping, request-size limits, and bounded rate-limit metadata. Deployment fails closed with `gateway_disabled` unless `TRANSLATION_GATEWAY_ENABLED=true`; the Vercel environment is detected even if `NODE_ENV` is not set as expected. GitHub Actions remains as CI and no longer attempts the retired GitHub Pages deployment.

The production build is approximately 827 kB JavaScript (267 kB gzip) and retains the existing >500 kB chunk warning. The personal fork synchronization, Vercel server-only variables, Firewall rate rule, owner allowance, Google budget/quota controls, explicit enablement, new deployment, live Function smoke test, paid provider behavior, and human translation/timing review remain unverified.

## 2026-10-08 — Responsive feedback and layout containment

Branch: `fix/responsive-feedback-layout`. The owner supplied a production screenshot showing the language-load Alert description collapsed into one-character columns while its retry button consumed the same row. The reproduced Ant Design 6 DOM left about 70 px for `.ant-alert-section` beside a 187 px `.ant-alert-actions` region.

| Command/check | Outcome |
| --- | --- |
| `npm run format:check` | Passed. |
| `npm run check` | Passed: TypeScript, zero-warning ESLint, 94 Vitest tests across nine files, and the production build. |
| `npm run check:build` | Passed: no legacy endpoint, environment-key marker, key-shaped literal, source maps, or historical HTML in `dist`. |
| `npm run test:e2e` | Passed all 13 mocked Chromium workflows in 11.1 seconds. New coverage verifies readable stacked language-error feedback, a contained retry action, the 240 px desktop sidebar minimum, full-width mobile stacking, and no horizontal overflow in major regions at 1024 px and 390 px. |
| `git diff --check` | Passed before the task commit. |

The language-load Alert now uses the inspected icon/section/action structure: readable content on the first row and a full-width wrapping retry button below it. Major app flex/grid children, Ant Design cards and feedback surfaces have scoped minimum-width and wrapping containment. The desktop sidebar uses a 240-384 px responsive width. The responsive audit also found that Ant Design's `Layout` row and zero-width `Content` selectors overrode the intended mobile stack; focused higher-specificity rules now make both sidebar and preview full-width below 640 px. Temporary desktop/mobile screenshots were visually inspected and were not committed.

The production build is approximately 827 kB JavaScript (267 kB gzip) and retains the existing >500 kB chunk warning. Provider traffic was mocked; no `.env` value was read and no paid translation request was made. Firefox, Safari, Edge and human review on additional device sizes remain unverified.

## 2026-10-08 — Modular folder and documentation refactor

Branch: `fix/responsive-feedback-layout`. This local refactor was not pushed or deployed. The professor/Classroom50 `.classroom50.yaml`, `.github/` workflow and `resources/` were not edited. The historical MVP HTML was moved unchanged to `docs/mvp/`; a screenshot generated from a mocked Chromium workflow was added to the README. No `.env` value was read, and no paid provider call was made.

| Command/check | Outcome |
| --- | --- |
| `npm run format:check` | Passed. |
| `npm run check` | Passed: TypeScript, zero-warning ESLint, 108 Vitest tests across nine files, production build and local Markdown-link check across 42 files. |
| `npm run check:build` | Passed: no legacy endpoint, credential/configuration marker, source map or historical HTML in `dist`. |
| Node syntax checks | Passed for the local adapter, gateway core, Vercel adapter and both Function entrypoints. |
| `npm run test:e2e` | Passed all 15 mocked Chromium workflows in 12.9 seconds, including irregular language/translation JSON recovery. The sandbox-only localhost restriction required a permitted rerun. |
| `git diff --check` | Passed before logging; repeat before commit. |

The browser code and tests now live under `frontend/`; the gateway core/local adapter/tests live under `backend/`. Root `api/` remains a pair of thin Vercel entrypoints so same-origin Function discovery continues. The Function adapter now bounds streamed request bytes, the gateway rejects empty translation inputs, and an English-only catalogue cannot mark the language setup ready. Malformed 200 translation JSON is rejected before download; no-op `TranslationProvider.clear()` was removed as obsolete visitor-key-era code.

The build remains approximately 828 kB JavaScript (267 kB gzip) and retains Vite's >500 kB chunk warning. The code audit does not certify absence of every hang or malformed provider case: local upstream fetch has no independent server timeout, provider output size is not capped here, public allowance/rate controls are unresolved, and paid/human language-timing review has not been performed. See `docs/audits/CODE_AUDIT_2026-10-08.md`.

## 2026-10-08 — Correct Features, Stories lecture alignment

The owner supplied the intended *5. Features, Stories* lecture after the refactor. The earlier *Literature Review* PDF was the wrong template for product discovery. I checked the new lecture's persona, scenario, story, feature and creep-audit examples against the current product records. The two owner-supplied personas now use its four-aspect card, and each has a short proposed scenario. Eleven provisional role/action/reason stories trace to eleven activation/input/action/output features. The gap map shows partial outcomes and leaves GitHub issue numbers unclaimed. The creep audit records a real documentation-taxonomy merge and removal of engineering checks from the user-feature list; it does not claim a shipped behavior cut. The owner chose to leave the lecture's third role and scenario TBD. No interview, three human corrections or user validation has been fabricated. AI observation: treating virtualization and automated tests as standalone user features had blurred the earlier inventory. Human surprise and kept/rejected reflection: `TBD - human review required`.

Verification after this documentation edit: `npm run check` passed TypeScript, zero-warning lint, 108 Vitest tests, production build and Markdown links across 45 files. `npm run format:check`, `npm run check:build` and `git diff --check` passed. Browser workflows were not rerun because application code did not change. The existing >500 kB JavaScript-chunk warning remains.

## 2026-10-09 — PR and GitHub backlog preparation

Branch `fix/responsive-feedback-layout` was pushed and [PR #5](https://github.com/aaronkr-2026-2/cbnu-soft-eng-software-engineering-project-group-3/pull/5) opened against `main`. The local `gh` login token was invalid and the connected GitHub app could read but not write this repository; remote writes used the existing Git credential only for each command, without printing or saving it. Retrospective issues [#6–#16](https://github.com/aaronkr-2026-2/cbnu-soft-eng-software-engineering-project-group-3/issues) cite implementing commits; existing #2 received its missing commit trace. Six open issues (#17–#22) keep unverified work open. [Backlog index](planning/BACKLOG.md) records the scope and limits.

| Command/check | Outcome |
| --- | --- |
| `npm run format:check` | Passed. |
| `npm run check` | Passed: TypeScript, zero-warning ESLint, 108 Vitest tests, production build and local Markdown links. |
| `npm run check:build` | Passed: no legacy endpoint, credential marker, source map or historical HTML in `dist`. |
| `npm run test:e2e` | Passed all 15 mocked Chromium workflows after a sandbox-only localhost `EPERM` on the first attempt. |
| `npm run check:docs` | Passed after the backlog documentation edits: local Markdown links resolve across 46 files. |
| `git diff --check` | Passed after the backlog documentation edits; repeat on the staged diff. |

The initial PR `verify` workflow passed on the published branch before the backlog documentation commit. Its final CI/merge result and the deployed Vercel state must be checked separately. This run made no paid provider request and did not read `.env`.

## 2026-10-09 — README product vision restored

The root README again contains the owner's exact lecture-required FOR/WHO/THAT/UNLIKE vision after the short description, live link and screenshot. No application code or deployment configuration changed. The earlier PR #5 merged to `main` at `d95c971`, with its final PR `verify` check passing; this README-only commit is local and has not been pushed or deployed.

| Command/check | Outcome |
| --- | --- |
| `npm run format:check` | Passed. |
| `npm run check` | Passed: TypeScript, zero-warning ESLint, 108 Vitest tests, production build and Markdown links across 46 files. |
| `npm run check:build` | Passed: no legacy endpoint, credential marker, source map or historical HTML in `dist`. |
| `git diff --check` | Passed before log updates; repeat on the staged diff. |

Browser workflows were not rerun for this documentation-only change. The existing >500 kB JavaScript-chunk warning remains. No paid provider call or live translation-quality review was performed.

## 2026-10-09 — English → Mongolian spot check and demo cases

The owner supplied local 301-cue English and translated Mongolian subtitle crops and reported mixed language-quality observations. Read-only comparison found matching cue indexes and exact time strings in all 301 blocks. The model/settings, manual-edit history and movie-audio alignment were not verified. The files remain outside Git; the demo gained eight original fictional cues modeling the reported categories, not movie excerpts.

| Command/check | Outcome |
| --- | --- |
| `npm run format:check` | Passed. |
| `npm run check` | Passed: TypeScript, zero-warning ESLint, 108 Vitest tests across nine files, production build and local Markdown links across 47 files. |
| `npm run check:build` | Passed: no legacy endpoint, credential/configuration marker, source map or historical HTML in `dist`. |
| `git diff --check` | Passed before the task commit. |

Browser workflows and live paid translation were not rerun: the production translation code was unchanged, and the new fixture tests cover parsing and continuation grouping only. Human Mongolian fluency, preferred corrections and model comparison remain open. Vite retains the >500 kB chunk warning (about 828 kB JavaScript / 267 kB gzip).

## 2026-10-09 — Jenna persona correction

The owner clarified Jenna's family situation, advanced English, and no-edit workflow. Persona, scenario, story and gap-map documents now distinguish her need for understandable unedited subtitles from the separate reviewer/editing capability. No runtime code or tests changed; the third fictional persona is still awaiting owner details and GitHub issue #22 remains open.

| Command/check | Outcome |
| --- | --- |
| `npm run format:check` | Passed. |
| `npm run check` | Passed: TypeScript, zero-warning ESLint, 108 Vitest tests, production build and Markdown links across 47 files. |
| `npm run check:build` | Passed: no legacy endpoint, credential/configuration marker, source map or historical HTML in `dist`. |
| `git diff --check` | Passed before the task commit. |

Browser workflows and live translation were not rerun for a documentation-only correction. The existing >500 kB JavaScript-chunk warning remains. Human quality thresholds, real-person validation and the third persona/scenario remain open.

## 2026-10-09 — Fictional persona wording

The persona document now states that Teddy and Jenna are fictional profiles of the audience the developer envisions. Its closing validation checklist was removed; the course's real-person evidence gap remains recorded elsewhere. No app behavior changed. `npm run format:check`, `npm run check` (typecheck, zero-warning lint, 108 Vitest tests, production build, 47 Markdown link checks), `npm run check:build` and `git diff --check` passed. Browser/live provider checks were not rerun. The existing >500 kB bundle warning remains.

## 2026-10-09 — Embedded persona scenarios

Following the owner's clarification of the lecture's allowed format, the two short scenarios now live under Teddy and Jenna in `docs/product/personas.md`; `docs/product/scenarios.md` was removed. Product links, the Week 4 current-state note and project state were updated. No application behavior changed. `npm run format:check`, `npm run check` (typecheck, zero-warning lint, 108 Vitest tests, production build and local Markdown links across 46 files), `npm run check:build` and `git diff --check` passed. Browser/live translation checks were not rerun for this document move; the existing >500 kB bundle warning remains.

## 2026-10-09 — GitHub follow-ups closed as not planned

At the owner's request, issues #17–#22 were closed as not planned, not completed. A read-only GitHub check found all six closed with that reason and no open issues. Documentation now preserves their unmet outcomes, especially the public-gateway spending and abuse-control prerequisite. No application code changed.

`npm run format:check`, `npm run check` (typecheck, zero-warning lint, 108 Vitest tests, production build and local links across 46 Markdown files), `npm run check:build` and `git diff --check` passed. Browser and live provider checks were not rerun for this issue/documentation update. The existing >500 kB bundle warning remains.

## 2026-10-16 — Architecture document in the course format

Windows 11, Node 22.23.3 / npm 10.9.9 (CI uses Node 24). `docs/ARCHITECTURE.md` now follows the professor's example structure, with a code map, feature flows, API table and two Mermaid diagrams. No application code changed. The fresh Windows clone had first checked out CRLF line endings, which failed the `demo.srt` round-trip test and Prettier; repo-local `core.autocrlf=false` restored LF files identical to `HEAD` before these results.

| Command/check | Outcome |
| --- | --- |
| `npm run format:check` | Passed. |
| `npm run check` | Passed: TypeScript, zero-warning ESLint, 108 Vitest tests across nine files, production build and local Markdown links across 46 files. |
| `npm run check:build` | Passed: no legacy endpoint, credential marker, source map or historical HTML in `dist`. |
| Mermaid render (Chromium, Mermaid 11.4.1) | Both architecture-document diagrams rendered without parse errors. |
| `git diff --check` | Passed before the task commit. |

Browser workflows were last run on this machine before the change (15/15 passed) and were not rerun for this documentation-only change. The existing >500 kB bundle warning remains. No paid provider call was made.

## 2026-10-29 — Public-repository security and privacy audit

Bundled Node 24.22.1 and temporary npm 10.9.9 on macOS. Synchronized the clean clone to `a601f65` before auditing. Installed the exact lockfile with lifecycle scripts disabled; package manifests and lockfile were unchanged. Initial sandbox DNS failures were retried with network permission. Added the root [security audit](audits/SECURITY_AUDIT_2026-10-29.md) and its documentation-link coverage; application behavior is unchanged.

| Command/check | Outcome |
| --- | --- |
| `npm run check` | Passed: typecheck, zero-warning lint, 108 Vitest tests across nine files, production build and links across 47 Markdown files. |
| `npm run format:check` | Passed. |
| `npm run check:build` | Passed. |
| `npm audit --package-lock-only --json` | Reported six affected development packages: four high and two moderate. Open findings; no automatic fix applied. |
| `npm audit --omit=dev --package-lock-only --json` | Zero known production dependency vulnerabilities. |
| Temporary signature/entropy scans and asset review | Scanned 101 baseline tracked files, 415 historical file blobs across 32 reachable commits, extracted PDF content/metadata, screenshot and fresh build. No actual credential detected. Existing Git identity/email metadata and course account linkage remain by explicit owner choice. |
| `git diff --check` | Passed before final staging; staged-file/content review repeated before the task commit. |

The temporary scanner used Git object enumeration and redacted location/category output; its method and limits are in the audit report. No local secret values were opened or copied to the report. The documentation-link checker now includes the root audit. No browser, paid provider, deployed penetration or cloud-control test was performed for this documentation/checker change. The existing >500 kB bundle warning remains. Public allowance/Firewall/quota evidence and upstream timeout/response-size limits remain unresolved. This audit uses a generic Git author/committer and preserves published history.

## 2026-11-05 — Reviewer guide and static English example

macOS, temporary standard Node 24.22.1 / npm 11.19.1, locked dependencies restored with `npm ci --ignore-scripts`. The app-bundled Node initially rejected the existing Rolldown native binding because of macOS signing identities; a standard runtime resolved it. npm registry DNS and the preview socket were blocked in the sandbox and retried with permission. The installed Chromium cache was older than locked Playwright, so its required Chromium Headless Shell 153.0.8010.12 was installed in a temporary directory. No manifest or lockfile changed.

| Command/check | Outcome |
| --- | --- |
| `npm run check` | Passed: typecheck, zero-warning lint, 108 Vitest tests across nine files, production build and local links across 47 Markdown files. |
| `npm run format:check` | Passed. |
| `npm run check:build` | Passed: no legacy endpoint, environment-key marker, key-shaped literal, source map or archived HTML in the build. |
| `PLAYWRIGHT_BROWSERS_PATH=/private/tmp/srt-reviewer-browsers npm run test:e2e` | Passed all 17 mocked Chromium workflows. New coverage includes guide placement, direct loading/reloading, history, theme, draft edit preservation, example download/upload and 390/320 px containment; the pending-request cancellation test also visits the guide. |
| Visual review | Inspected desktop light/dark and mobile screenshots. Fixed underlying Ant Design controls showing through the guide and prevented narrow-screen group-number wrapping before the final passing run. Screenshots remain ignored test artifacts. |
| Static sample | Browser download parsed as 461 cues with final end time `00:22:33,185`; upload succeeded. The supplied file uses a neutral public filename and LF line endings; cue text, indexes, timecodes and its UTF-8 BOM are unchanged. |
| `npm run test:e2e -- --grep 'reviewer deep link'` | Passed again after LF normalization, including a fresh build, sample download/parse/upload and mobile layout. |
| `npm run check:docs`, `git diff --check` | Rechecked after documentation/log updates before the local task commit. |

The guide is `/#reviewers-guide`; no router, gateway, provider or subtitle algorithm changed. Keeping the inactive workspace measured, inert and transparent preserves virtualized draft forms. The owner clarified that quality ratings identify groups, not cues; Group 213/cue 251 remains an explicitly disclosed mismatch in this sample. The owner requested this static crop despite the earlier local-only sample rule; no copyright ownership or redistribution license is asserted. The existing >500 kB bundle warning, production-control prerequisites and live language/timing evidence remain open. No paid translation, public deployment or push was performed.

## 2026-11-19 — Formatter/linter verification and dead-code cleanup

| Command/check | Outcome |
| --- | --- |
| `npm run format:check`, `prettier --write` (same paths) | Passed before and after the cleanup; the write run changed no files. |
| `npx eslint . --max-warnings 0`, `npx tsc --noEmit` | Passed before and after the cleanup. |
| `npm run check` | Passed: typecheck, zero-warning lint, 108 Vitest tests across nine files, production build and local links across 47 Markdown files. |
| `npm run check:build` | Passed. |
| `npm run test:e2e` | Passed all 17 mocked Chromium workflows after installing the missing local Playwright Chromium headless shell (v1243). |

Removed `speakerSegments()` (only a unit test called it after joined speech moved batching to `speechUnits()`) and the `.eyebrow` CSS rule (unused since its two spans were removed). The speaker-boundary assertion now calls `sourceSections()` directly. The existing >500 kB bundle warning remains.

## 2026-11-19 — Picker options hidden under Reduce Motion

| Command/check | Outcome |
| --- | --- |
| Live-site probe (Playwright Chromium and WebKit, `reducedMotion: 'reduce'`) | Reproduced: the language dropdown rendered with all options but at `-1000vw, -1000vh` (off-screen). With motion allowed, or with only the app's reduced-motion CSS rule deleted, it rendered under the field. Firefox could not launch in the local sandbox. |
| New E2E test before the fix | Failed as expected: option present with viewport ratio 0. |
| Fixed local build probe (Chromium and WebKit, motion on and off) | Dropdown rendered under the field in all four cases; WebKit screenshot inspected. |
| `npm run format:check`, `npm run check`, `npm run check:build` | Passed: typecheck, zero-warning lint, 108 Vitest tests, build, 47 Markdown files' links and the build scan. |
| `npm run test:e2e` | Passed all 18 mocked Chromium workflows, including the new reduced-motion picker test. |

The owner's Mac reported `reduceMotion=1`. Not yet deployed: the live site keeps the bug until this commit reaches `main` and Vercel redeploys.

## 2026-11-19 — Dark-mode overscroll bars

| Command/check | Outcome |
| --- | --- |
| Live-site inspection (Playwright WebKit and Chromium, dark scheme, 1280 and 390 px) | `html`/`body` backgrounds were transparent (browser canvas white); only `.app` was dark. The document did not overflow; `.sidebar-controls` and `.content` were the scroll containers. |
| Fixed local build (same engines/widths) | `overscroll-behavior: none` computed on the root in all four cases. |
| `npm run format:check`, `npm run check`, `npm run check:build` | Passed: typecheck, zero-warning lint, 108 Vitest tests, build, 47 Markdown files' links and the build scan. |
| `npm run test:e2e` | Passed all 18 mocked Chromium workflows. |

Headless browsers cannot reproduce trackpad elastic scrolling, so the visual result still needs a manual check in Safari after deployment.

## 2026-11-19 — Accessibility, security and code-quality audits

| Command/check | Outcome |
| --- | --- |
| `npm run format:check`, `npm run check` (before writing reports) | Passed: typecheck, zero-warning lint, 108 Vitest tests in nine files, build (existing >500 kB chunk warning) and links across 47 Markdown files. |
| `npm run test:e2e` | Passed all 18 mocked Chromium workflows. |
| axe-core 4.14.1 via Playwright Chromium (local production build, mocked API) | 36 runs (9 states × light/dark × 1280/390 px): `color-contrast`, `label-content-name-mismatch`, `aria-progressbar-name`, and `region` on the open picker popup; `aria-prohibited-attr` needs review. |
| Keyboard/DOM probes | Dark focus ring 1.29:1 (buttons) and 2.73:1 (cue cards); focus lost to `BODY` after Edit/Cancel; translated text inherits `lang="en"`; 56 px of a focused card under the sticky heading; no horizontal overflow at 320/390/1280 px. |
| Lighthouse 13.6.0 (live site, mobile / desktop) | Performance 73 / 100, Accessibility 96 / 96, Best Practices 96 / 96, SEO 100 / 100. |
| Live requests (zero cost) | `POST /api/translation` with `{}` returned 400 `invalid_request` (gateway enabled); a cross-origin `text/plain` POST was parsed; no CSP, `nosniff`, frame, referrer or permissions headers; HSTS present; `.env`, `.git`, source maps and the archived MVP returned 404. |
| `npm audit --package-lock-only` / `--omit=dev` | 15 affected development packages (4 high, 11 moderate) / 0 production. |
| knip 6.46.1, jscpd 5.4.3 | No unused files or dependencies; 6 exports used only inside their own module; 0.98% duplication. |
| Vitest coverage (`@vitest/coverage-v8` 5.0.1, temporarily linked, then removed) | Lines 74.5%, branches 58.8%; core 97–100%; UI components covered only by e2e. |
| Informational `strictTypeChecked` + `jsx-a11y` strict lint; `tsc` with stricter flags; `checkJs` on the gateway | 56 production findings, mostly stylistic; jsx-a11y 0; `noUncheckedIndexedAccess` 104 errors; gateway `checkJs` 37 errors. |
| Secret patterns in `a601f65..HEAD` additions, tracked files and `dist/` | 0 hits. |
| `npm run check:docs`, `npm run format:check`, `npx eslint scripts --max-warnings 0` (after writing reports) | Passed: links resolve across 51 Markdown files (now including `audit/`); formatting and lint clean. |

Audit tools ran from a temporary directory; `package.json`, the lockfile and `node_modules` are unchanged. No paid translation request was sent.

## 2026-11-19 — Audit reports rewritten for readability

| Command/check | Outcome |
| --- | --- |
| `npm run check:docs`, `git diff --check` | Passed: local links resolve across 51 Markdown files; no whitespace errors. |

Documentation-only change to `audit/*.md`. No application code changed, so app checks were not re-run; the 2026-11-19 audit section above holds the current verification.

## 2026-12-07 — Gateway cross-site/JSON checks and Google timeout (SEC-02, SEC-06)

| Command/check | Outcome |
| --- | --- |
| `npx vitest run backend` | 15 gateway/Function tests passed, including new 415, 403, same-origin, cache-header and 504 timeout tests. |
| Key-less local `node backend/server/index.mjs` + `curl` | Cross-site POST 403; `text/plain` POST 415; same-origin JSON reached the gateway and stopped at the missing key (500 `gateway_failure`), so nothing was sent to Google. |

Full-suite results for this branch are recorded in the music-symbol entry below.

## 2026-12-07 — Dropped ♪ repair and line-level failures

| Command/check | Outcome |
| --- | --- |
| `npm run format:check`, `npm run check` | Passed: typecheck, zero-warning lint, 119 Vitest tests in nine files (108 before this branch), build (existing >500 kB chunk warning) and links across 51 Markdown files. |
| `npm run test:e2e` | Passed all 18 mocked Chromium workflows. |
| `npm run check:build` | Passed. |
| Local production build + the four recorded real Google NMT responses from the 2026-12-06 live run (Reviewer Guide sample, Mongolian; no request sent to Google) | Adult and Children both completed 461/461 with Download enabled; all four request bodies matched the recording. The previously failing line reads `♪ 'Өөр нэг охин дурлачихлаа' ♪`. |

Not yet deployed; the live site still runs the old code until this branch is merged and Vercel redeploys.

## 2026-12-09 — TLLM 120-line batches and per-minute pacing

| Command/check | Outcome |
| --- | --- |
| Live probes against the deployed gateway (`2e8e68b`) | Languages and NMT healthy, with all four sample batches at 0.5–1.6 s. TLLM 128-line batch: immediate 403 `rate_limited`, repeatable. TLLM 32 + 64 lines in one minute passed, and a further 64 were refused. |
| Local batch plan for the Reviewer Guide sample (TLLM, Korean) | 120 + 120 + 120 + 43 lines; roughly 3 minutes including pacing. |
| `npm run format:check`, `npm run check` | Passed: typecheck, zero-warning lint, 124 Vitest tests in nine files (119 before; new tests cover pacer arithmetic, a paced TLLM wait, unpaced NMT, the 121-line rejection and 120-line TLLM batches), build (existing >500 kB chunk warning) and links across 51 Markdown files. |
| `npm run test:e2e`, `npm run check:build` | Passed all 18 mocked Chromium workflows; build scan passed. |

Not yet deployed or re-tested live with real TLLM traffic.

## 2026-12-09 — Live re-test after PR #27 and presentation fact check

| Command/check | Outcome |
| --- | --- |
| PR #27 CI (`verify`), merge, fork sync | CI passed in 2m6s; merged as `d4d7904`. The fork fast-forwarded, Vercel reported success, and the live `index-DqC2qMP2.js` matched a local build of `main`. |
| Live Playwright run, Reviewer Guide sample → Mongolian, NMT | 461/461 in 3 s; 4 requests, all HTTP 200. The download kept every index and timecode. |
| Live Playwright run, same sample, TLLM | 461/461 in 3 min 4 s; 4 requests, all HTTP 200, and the pacing cooldown was shown. The download kept every index and timecode and matched the owner's own TLLM file on all 461 cues. |
| Deck QA (`validate.py --original`, LibreOffice render of all 18 slides) | Validation passed. Every changed slide was inspected for overflow and fixed. |

The two live runs cost about $0.56 of owner credit at list price. Translation quality was not judged.

## 2026-12-10 — Moved ♪ repair and partial download

| Command/check | Outcome |
| --- | --- |
| Live reproduction: cue 241 of the owner's Leviticus SRT through the app's adapter and the live gateway (NMT → Mongolian) | Before: Google returned `♪ Гол мөрөн бүр... ♪ гэдэгт би итгэдэг`, and the line failed. After the fix, the same answer is accepted as `♪ Гол мөрөн бүр... гэдэгт би итгэдэг ♪`. |
| `npm run format:check`, `npm run check` | Passed: typecheck, zero-warning lint, 128 Vitest tests (124 before), build (existing >500 kB chunk warning), and links across 51 Markdown files. |
| `npm run test:e2e`, `npm run check:build` | All 18 Chromium workflows passed. The partial-failure flow now downloads and checks both cues. The build scan passed. |

Not yet deployed.

## 2026-12-10 — License, AI-use disclosure and docs layout

| Command/check | Outcome |
| --- | --- |
| `npm run check:docs` | Passed: every local Markdown link resolves across 56 files, including `docs/audits/` and `docs/presentation/`. |
| `npm run check`, `npm run format:check` | See the commit; no application code changed. |
