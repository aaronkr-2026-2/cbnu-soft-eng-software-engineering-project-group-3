# Final presentation

This folder holds the deck for the Software Engineering final: the rehearsal on 12/10, and on 12/15 a before/after presentation, a live code walkthrough and a written exam. It also records how the deck was made and fact-checked.

| File | What it is |
| --- | --- |
| `SRT Translator - Final Presentation.pptx` | The current deck: 18 slides, about 11 minutes with the speaker notes and the live demo. |
| `SPEECH.md` | A spoken script, slide by slide. Each slide ends with a line that leads into the next, and the demo slide has a fallback if the internet fails. |
| `CODE_WALKTHROUGH.md` | Onboarding-style explanation of the code for the walkthrough: where it starts, what happens when, the reason behind the odd-looking patterns, and a one-line answer for each main file. |
| `previous-conversation/` | **Local only, git-ignored**, because it holds personal paths and data. It contains:<ul><li>`transcript.md`: a readable export of the Claude Code session that drafted the deck.</li><li>`raw/`: the original session files.</li><li>`memory-snapshot/`: that session's memory notes.</li><li>The Dec 7 draft, before the Dec 9 edits.</li></ul> |

## What happened in the previous conversation (Dec 6–8, 2026)

A Claude Code session run from `~/Downloads` (`668da23c…`):

1. **Request:** check that the app works in production with the Reviewer Guide sample, compare the repo with the professor's lecture checklists, explain what the final needs, and draft a 5–10 minute deck with simple, true diagrams and no invented facts.
2. **Production test, Dec 6:**
   - NMT stopped at **0/461**: Google dropped one closing ♪, and the strict check threw away the whole 128-line batch.
   - TLLM got Google's per-minute quota error on all 3 attempts.
3. **Deck:**
   - Draft 1 had 13 slides.
   - Draft 2 had 16 slides in an Apple-keynote style, made after the owner's feedback: no footer or slide numbers, highlighted key words, plain-language "limits" slide, a "What I learned" section, and no walkthrough or AI disclosure on the last slide (the disclosure stays in the speaker notes).
4. **Gap analysis against the lectures:** among the gaps were the open peer issues #24–26, about 120 "TBD" AI-log fields, no audit finding fixed yet, and missing small files (STYLE.md, LICENSE, a privacy page).
5. **Fixes, committed locally on Dec 7:**
   - `1227d56`: gateway hardening (cross-site 403, JSON-only 415, 25 s Google timeout, cached language list).
   - `da142f5`: the ♪ fix (restore a dropped edge ♪; one bad line fails only its group).
   - The owner chose to leave the $300 spending protection (SEC-01) alone and not to fill in the TBDs.
6. **Also answered:** code written with AI is ordinary code the owner can edit by hand; stopping a Claude subscription only removes the assistant.

Those fixes, and the TLLM pacing fix (`00a9327`), were merged in PR #27 and deployed on Dec 9.

## Changes on Dec 9

At the owner's request:

- **Slide 1:** the owner's own frames from cue #247: the English line and the app's Mongolian (TLLM) line.
- **Slide 2:** "Movie night was a disaster", in the project category "scratch my own itch" (lecture 5, *Features, Stories*): a brand-new movie in superb quality, no subtitles yet, and streaming services won't have the movie for weeks or months.
- **Slide 3:** a "Who it's really for" section: a very small group of tech-savvy viewers, from the Reviewer Guide's audience text.
- **New slide 4:** "Quick live demo"; the presenter switches to Safari.
- **MVP slides:** the "fake Gemini" item is removed, because the owner knew it was a backlog placeholder. Slide 12's first mistake is replaced with another logged one: the AI blamed Google "DDoS protection" with no evidence.
- **Slide 13:** a "first prompt is always the project plan" trick:
  - what the project is, the workflow, the checks and the outcome of every path, the look;
  - UI library and elements (Ant Design and its llms.txt);
  - library docs, with their limits saved to memory;
  - GitHub and Vercel connected so it checks statuses.
- **New slide 15:** the main rules from `AGENTS.md` and `docs/DEVELOPMENT_RULES.md`, grouped into Facts only, Keys and money, Code, and Every change.
- **Slides 10 and 17:** updated after the Dec 9 deployment and live tests.
- **Slide 18:** for the professor's code walkthrough, the GitHub repository now has a clickable link and its own QR code next to the app's. Both QR codes were decoded to confirm their URLs.

## Fact check, Dec 9

Every number and claim was checked against the repository or a live run. Corrected:

| Slide | Was | Now | Evidence |
| --- | --- | --- | --- |
| 10 | "With the ♪ fix (simulated)" | Dec 9, live: 461/461, 4 requests, 3 s | Live NMT run; every index and timecode matched the source |
| 11 | 108 unit tests | 124 unit tests | `npx vitest run` |
| 11 | CI "on every push and PR" | on every PR and every push to `main` | `.github/workflows/ci.yml` |
| 12 | ChatGPT/Codex Sep–Oct; Claude Code Oct–Nov | Sep–Nov; Oct–Dec | Tool lines in `docs/AI_DETAILED_LOG.md` |
| 17 | ♪ bug and "too many requests" open | Both fixed and live | Live runs: NMT 461/461 in 3 s; TLLM 461/461 in 3 min 4 s, 4 of 4 requests accepted |
| 8 (notes) | "at most 128 lines" | 128 for NMT, 120 for TLLM | `maxBatchLines()` in `googleTranslate.ts` |

Confirmed unchanged:
- **MVP:** 1,187 lines, commit `b64bc59` on Sep 15, `translate_a/single`.
- **ADRs:** ADR-002 on Sep 16 and ADR-004 on Sep 18; 6 ADRs in total.
- **Product and sprints:** 2 personas, 11 stories, sprint records for weeks 2–5.
- **Infrastructure:** 3 audits, 2 Vercel Functions, 18 browser tests.
- **Code:** the joining rule in `groups.ts`; `.env` git-ignored, with placeholders in `.env.example`.
- **Slide 8:** its Mongolian is the real Dec 6 NMT output. Google's NMT wording for those lines has changed since, so the slide keeps its date.
- **Slide 17:** "toast" → "шарсан талх" (toasted bread) with NMT; TLLM gave "шатсан" (burnt).

## Open points for the owner

- **A rule left off slide 15:** `AGENTS.md` says translation must stay off until a rate limit and Google budget controls exist. Production has it on, which is SEC-01, admitted on slide 17. Decide whether to show that rule.
- **Slide 2 wording:** it says "No subtitles yet" rather than "no subtitles", because the app needs the English `.srt`.
- **Length:** the talk is about 11 minutes with the demo. Trim if the limit is 10.
- **Preview:** the deck was previewed in LibreOffice. Open it once in PowerPoint to confirm the fonts and fit.
