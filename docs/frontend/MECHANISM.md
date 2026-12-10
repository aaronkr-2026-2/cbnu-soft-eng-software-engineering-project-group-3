# Frontend mechanism

Updated: 2026-11-05. `frontend/src/` is the browser app; `frontend/e2e/` holds mocked Chromium workflows.

| Layer | Path | What it owns |
| --- | --- | --- |
| App/UI | `frontend/src/app/`, `frontend/src/features/translator/` | Ant Design shell, settings, virtual paired review, editing, local job state and download. |
| Reviewer guide | `frontend/src/features/reviewer-guide/`, `frontend/public/examples/` | Hash-addressed review instructions and the explicitly requested static English sample download. The shell keeps the hidden translator mounted so navigation preserves the file, settings, job and unsaved edits. |
| SRT domain | `frontend/src/core/srt/` | Strict parse/serialize, original cue identity/time strings, safe supported markup. |
| Subtitle domain | `frontend/src/core/subtitles/` | Continuation grouping, structural units, approximate redistribution, wrapping and readability checks. |
| Provider boundary | `frontend/src/services/translation/` | `/api` calls, batching, estimates, timeout/retry, response-shape and result validation. |

## From file to download

1. Parse a local UTF-8 `.srt` (≤5 MiB) or show a visible import error; do not partially import invalid blocks.
2. Discover languages through `/api/translation/languages`, validate the JSON, exclude English, then require an explicit reading profile before Start. A malformed or empty target list keeps Start unavailable and offers Retry.
3. Build bounded groups from lowercase/ellipsis continuations. Both NMT and TLLM receive joined speech; speaker/sound/music structure may create separate inputs. Estimate cost from these prepared inputs.
4. Send batches sequentially. TLLM batches hold at most 120 lines and wait, shown as a cooldown, until sending would keep this tab within 120 lines per 61 seconds (Google counts each line against the project quota). Timeouts, transient failures and a visible cancelable quota cooldown have bounded retries. A malformed 200 response (wrong count or shape) is treated as a failure. Each line is then checked on its own: a ♪ Google dropped at a line's start or end is restored, and a line that still fails its text/markup/structure checks fails only its group, while the job continues and saves every valid group.
5. Distribute joined output approximately across only its source cues, preserve exact original times, show review warnings and allow edits. Download when no job is running and at least one cue is translated; untranslated cues keep their original text (`withSourceFallback`). Reload/closed-tab recovery is not implemented.

`useTranslator.ts` guards stale file reads, canceled jobs and late API results. `job.ts` keeps valid sibling groups after a failed line or local redistribution error, keeps going through later batches and preserves completed groups/edits during in-tab retry. The domain modules do not import React or network code. See [formatting contract](../requirements/SUBTITLE_FORMATTING_SPEC.md) and [architecture](../ARCHITECTURE.md).
