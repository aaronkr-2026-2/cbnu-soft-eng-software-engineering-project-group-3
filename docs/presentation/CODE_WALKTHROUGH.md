# Code walkthrough: onboarding to SRT Translator

How a senior developer would explain this codebase to a new junior who knows some React but has never seen the project: where it starts, and what happens when. Use it to prepare for the final's code walkthrough. Line links point at the code as of 2026-12-10.

**In one sentence:** a React app reads a subtitle file, sends **only the text** through our own small server to Google, and puts the translations back into the **original time slots**.

Almost everything happens in the browser. The server exists for one reason: to keep the API key secret.

## 1. The map: where things live

```
frontend/src/
  main.tsx                  ← React starts here
  app/                      ← the screen: App.tsx (layout), theme.ts, styles.css
  features/translator/      ← the app's behaviour
     useTranslator.ts       ← the "brain": all state + actions
     job.ts                 ← runs the translation, batch by batch
     VirtualCueList, CueRow ← the subtitle cards you see
  core/                     ← pure subtitle logic, no React, no network
     srt/srt.ts             ← read and write .srt files
     srt/markup.ts          ← <i>/<b>/<u> handling, ♪ repair
     subtitles/groups.ts    ← join sentences, split translations back
     subtitles/subtitles.ts ← line wrapping, reading-speed warnings
  services/translation/     ← talking to the server
     provider.ts            ← the interface ("a translator can do X")
     googleTranslate.ts     ← the real implementation: fetch, retries, checks
     batches.ts             ← pack lines into requests, estimate cost
backend/server/             ← the gateway (the only code that knows the key)
api/                        ← 2 tiny files Vercel needs; they call backend/
```

The layers depend on each other in one direction:
- **`core/`** never imports React or `fetch`. It's plain functions, easy to test.
- **`services/`** talks to the network, but never touches React state.
- **`features/`** connects the two to the UI.

Most bugs belong in exactly one layer, so you can usually tell where to look.

## 2. Where it starts

**On your laptop:** `npm run dev` runs [`scripts/dev.mjs`](../../scripts/dev.mjs), which starts **two processes**:
- the gateway on port 8787 ([`backend/server/index.mjs`](../../backend/server/index.mjs)), which reads the key from `.env`;
- Vite on port 5173, which serves React.

Vite forwards every `/api` request to 8787 ([`vite.config.ts`](../../vite.config.ts)). Vite itself never reads `.env` (`envDir: false`), so the key can't end up in the browser bundle.

**In production:** Vercel serves the built React files. `/api/translation` runs [`api/translation.mjs`](../../api/translation.mjs), a Vercel Function that calls the **same** `translationGateway.mjs` as the local server. One brain, two wrappers.

**In the browser:**
1. `index.html` loads `main.tsx`, which renders `<App/>` ([`main.tsx:6`](../../frontend/src/main.tsx#L6)).
2. `App` sets up the theme, then renders `Translator` ([`App.tsx:654`](../../frontend/src/app/App.tsx#L654)).
3. `Translator` calls `useTranslator(engine)` once ([`App.tsx:82`](../../frontend/src/app/App.tsx#L82)). From here on, the hook owns all the data.
4. On mount, the hook runs `loadLanguages` ([`useTranslator.ts:76`](../../frontend/src/features/translator/useTranslator.ts#L76)). It creates a `GoogleTranslate` provider and fetches `/api/translation/languages` to fill the language picker. If that fails, **Start stays disabled**.

## 3. What happens when: one file, start to finish

**① Upload.** `loadFile` ([`useTranslator.ts:124`](../../frontend/src/features/translator/useTranslator.ts#L124)) checks that the file:
- is a `.srt`;
- is at most 5 MiB;
- is strict UTF-8.

Then `parseSrt` ([`srt.ts:27`](../../frontend/src/core/srt/srt.ts#L27)) turns it into `Cue[]`. Parsing is all-or-nothing: if one block is broken, **nothing is imported**. Notice each cue has both an `id` (`cue-62`, our own) and an `index` (the number from the file). We never trust the file's numbering.

**② Choose settings.** Every change to engine, language or profile recomputes the estimate in a `useMemo` with `estimateTranslation` ([`batches.ts:37`](../../frontend/src/services/translation/batches.ts#L37)). That one function does the grouping, the batching **and** the cost. `canStart` ([`useTranslator.ts:204`](../../frontend/src/features/translator/useTranslator.ts#L204)) is derived, not stored. That's deliberate: no duplicated state that can get out of sync.

**③ Press Start.** `start()` ([`useTranslator.ts:213`](../../frontend/src/features/translator/useTranslator.ts#L213)) calls `runJob` ([`job.ts:38`](../../frontend/src/features/translator/job.ts#L38)). The whole pipeline:

```
cues ──groupCues──▶ groups ──speechUnits──▶ units ──providerHtml──▶ batches
                    (join "...but it's" (split speakers,   (escape & < >)  (≤128 lines,
                     onto the previous)   [sounds], ♪)                     120 for TLLM)
                                              │
     one batch at a time:  translateBatch ──▶ POST /api/translation ──▶ gateway ──▶ Google
                                              │
results ──distributeTranslation──▶ one chunk per original cue ──formatTranslation──▶ ≤2 lines × 42
                                              │
                                   setTranslations(...) → the UI updates
```

The three parts you'll be asked about:

- **Grouping** ([`groups.ts:8`](../../frontend/src/core/subtitles/groups.ts#L8)):
  - A cue that starts with a lowercase letter or `…` continues the previous cue.
  - `speechUnits` ([`groups.ts:84`](../../frontend/src/core/subtitles/groups.ts#L84)) then makes sure a speaker dash, a `[door slams]` or a ♪ lyric is never merged into speech.
- **The network** ([`googleTranslate.ts:298`](../../frontend/src/services/translation/googleTranslate.ts#L298)):
  - Every request has a 15 s timeout and 3 attempts.
  - Google's per-minute quota error gets a 60 s cooldown.
  - For TLLM, the `LinePacer` ([`googleTranslate.ts:35`](../../frontend/src/services/translation/googleTranslate.ts#L35)) waits before sending if the batch would go over Google's 120 lines a minute.
  - Each returned line is checked on its own: markup, brackets and ♪ structure.
  - Before that check, `restoreMusicEdges` ([`markup.ts:151`](../../frontend/src/core/srt/markup.ts#L151)) repairs a ♪ that Google **dropped** or **moved** away from the start or end of a song line. Mongolian puts the verb last, so Google sometimes moves the closing ♪ into the middle.
  - A line that still fails fails **only that line**.
- **Putting it back** ([`groups.ts:127`](../../frontend/src/core/subtitles/groups.ts#L127)):
  - One Mongolian sentence is split across the original cues by **reading time**: a longer cue gets more text.
  - It breaks at word boundaries (`Intl.Segmenter`) and prefers punctuation.
  - It's approximate, which is why the UI marks these cues for review.

`runJob` has two failure levels, and it's worth understanding why:
- **A bad group:** it's marked failed, and the job **continues**.
- **A failed request** (network, quota, malformed JSON): the job **stops** ([`job.ts:125`](../../frontend/src/features/translator/job.ts#L125)). We don't know what happened, so we don't guess.

Retry only sends the cues that are still unfinished.

**④ The gateway** ([`translationGateway.mjs:221`](../../backend/server/translationGateway.mjs#L221)). Small, and paranoid:
1. It rejects requests started by other websites (403) and requests that aren't JSON (415).
2. It refuses everything in production unless `TRANSLATION_GATEWAY_ENABLED=true`.
3. It checks the body: 1–128 strings, a valid language code, at most 100 KB.
4. It adds the key as a header and calls Google, with a 25 s timeout.

Google's error text **never** reaches the browser. `gatewayFailure` ([`translationGateway.mjs:248`](../../backend/server/translationGateway.mjs#L248)) turns it into a safe category such as `rate_limited` or `billing`, and the frontend maps each category to a fixed message.

**⑤ Review and edit.** `VirtualCueList` uses `@tanstack/react-virtual`, so only the cards on screen exist in the DOM; a 2,500-cue file stays fast. `CueRow` is wrapped in `memo`, so editing one card doesn't re-render the others. Saving calls `saveEdit` ([`useTranslator.ts:297`](../../frontend/src/features/translator/useTranslator.ts#L297)), which validates the text and marks the cue as edited.

**⑥ Download.** `canDownload` ([`useTranslator.ts:318`](../../frontend/src/features/translator/useTranslator.ts#L318)) is true once **at least one cue is translated** and no job is running. `download()` uses `withSourceFallback` ([`srt.ts:100`](../../frontend/src/core/srt/srt.ts#L100)): any cue without a translation (failed, or never reached) keeps its **original text**. `serializeSrt` ([`srt.ts:77`](../../frontend/src/core/srt/srt.ts#L77)) then writes every cue with its original index and timecode into a Blob, and the file saves as `name.mn.srt`. The sidebar says how many lines stay in English. No server is involved.

## 4. Patterns that look odd until you know why

- **AbortController everywhere.**
  - Cancel aborts both the current fetch and any cooldown wait.
  - The `current()` check in `start()` drops results from an old job, so a slow response can't overwrite newer state.
- **Refs for "secret" bookkeeping.** These change no UI, so they don't need re-renders:
  - `jobInFlight` stops a double-click from starting two jobs.
  - `fileRevision` ignores a slow file read if the user has already picked another file.
- **`format: 'html'`.** This is how Google keeps `<i>` tags intact. So we escape `& < >` before sending (`providerHtml`) and decode exactly once afterwards.
- **The provider interface** ([`provider.ts`](../../frontend/src/services/translation/provider.ts)). `job.ts` only knows about `translateBatch` and `getLanguages`. Adding Gemini later means writing a new class with those two methods; nothing else changes.

## 5. Tests

- **Unit tests** sit next to the code (`*.test.ts`). Run them with `npm test`.
- **Browser tests** are in `frontend/e2e/` (`npm run test:e2e`). They intercept every `/api` call with fake answers, so **tests never spend money**.
- **`npm run check`** runs everything CI runs: types, lint, tests, build and doc links.

## 6. If someone points at a file, the one-line answer

| File | "This is…" |
|---|---|
| `srt.ts` | the strict reader and writer; timecodes are never changed, and untranslated cues keep their original text in the download |
| `markup.ts` | safe handling of `<i>`/`<b>`/`<u>`, entities, and repairing a dropped or moved ♪ |
| `groups.ts` | joins continuing speech, then splits the translation back by reading time |
| `batches.ts` | packs lines into safe requests and estimates the cost |
| `googleTranslate.ts` | the only browser code that touches the network: timeouts, retries, pacing, answer checks |
| `job.ts` | runs batches in order; a bad group doesn't stop the rest, a failed request does |
| `useTranslator.ts` | the React glue: all state, and the actions the UI calls |
| `translationGateway.mjs` | the only place with the key: validate, call Google, hide its errors |
| `App.tsx` | the layout and wiring, built with Ant Design |

**Your first day:** run `npm run dev`, load the Reviewer Guide sample, and put a breakpoint in `groupCues`. Watch cues 62–64 become one group. Then read `job.test.ts`: the test names describe the behaviour better than any document.
