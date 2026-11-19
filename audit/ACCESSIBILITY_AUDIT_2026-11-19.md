# Accessibility Audit — 2026-11-19

*Can everyone use SRT Translator, whether they rely on a keyboard, a screen reader, voice control or dark mode? Mostly yes. This report shows where it falls short and how to fix it.*

Commit `2e8e68b` · the live site served the same build · benchmark: [WCAG 2.2](https://www.w3.org/TR/WCAG22/) Level AA

## The short version

**The app has a good foundation, but it does not pass WCAG 2.2 AA yet.**

Much is already right. The page has real headings and landmarks, every control has a label, errors are announced, reduced motion is respected, and nothing scrolls sideways even on a 320 px phone. Lighthouse scores it **96/100**.

Three problems matter most:

1. **In dark mode, keyboard users can't see where they are.** The focus ring is almost the same colour as the background.
2. **Some text is too faint to read comfortably.** Ant Design's default greys, blues and reds were never adjusted for this theme.
3. **Screen readers pronounce translations as if they were English.** Translated text isn't tagged with its language.

The first two are mostly fixed in one file (`theme.ts`), and the third needs one attribute. The project's own requirements already ask for "keyboard access, visible focus, non-color status, theme contrast and reduced-motion behavior", so these fixes close gaps against the project's own rules.

## At a glance

| | ID | What's wrong | Where the fix goes |
| --- | --- | --- | --- |
| 🔴 | A11Y-01 | Dark-mode focus ring is nearly invisible | Theme tokens + one CSS rule |
| 🔴 | A11Y-02 | Placeholders, hints, some links and the Cancel button are too faint | Theme tokens |
| 🔴 | A11Y-03 | Translations aren't tagged with their language | One `lang` attribute in `CueRow` |
| 🟠 | A11Y-04 | The logo button's hidden name doesn't match its visible text | One `aria-label` |
| 🟠 | A11Y-05 | The progress bar has no name | One `aria-label` |
| 🟠 | A11Y-06 | Editing a cue sends keyboard focus to the top of the page | Focus handling in `CueRow` |
| 🟠 | A11Y-07 | A screen reader may read the ticking clock aloud | Smaller live region |
| 🟠 | A11Y-08 | Every cue is its own landmark and two tab stops | List semantics |
| 🟡 | A11Y-09 | The sticky heading covers part of the focused cue | One CSS rule |
| 🟡 | A11Y-10 | Important details are in 10–11 px text | CSS sizes |
| 🟡 | A11Y-11 | No "skip to preview" link | Small addition |
| ⚪ | A11Y-12 – 14 | Notes on uppercase text, new tabs and target sizes | Optional |

🔴 **High**: fails WCAG AA and blocks or badly hurts a core task. 🟠 **Medium**: fails A/AA with a workaround, or is a serious usability barrier. 🟡 **Low**: an AAA-level gap or a best practice. ⚪ **Info**: worth knowing; no change required.

---

## 🔴 A11Y-01 — In dark mode, the focus ring disappears

**Main point: a keyboard user in dark mode can't tell which control is focused.**

When you press Tab, the focused button gets a ring. In dark mode that ring is dark green drawn on near-black, at a contrast of **1.29:1**. WCAG asks for at least 3:1. Light mode is fine. Many people run dark mode as their OS default, and they get a page where the focus ring is effectively missing.

**What we measured** (focus reached with the Tab key):

| Control | Light | Dark |
| --- | --- | --- |
| Buttons and the theme switch | 3.46:1 ✅ | **1.29:1** ❌ |
| Cue cards | 5.95:1 ✅ | **2.73:1** ❌ |
| The link inside the cost card | **1.37:1** ❌ | **1.00:1** ❌ |
| Select fields | clear green border ✅ | faint dark-green border ❌ (screenshot) |

**Why it happens:** Ant Design's dark algorithm darkens the brand green (`#42664d` → `#3b5a44`, focus border `rgb(34,45,37)`). Inside the cost card, the ring sits on a `--hover` background that is almost the same colour, so it vanishes in both themes.

**Fix:** give dark mode its own lighter primary colour, for example around `#6fa07c`, which measures 6.1:1 on `#141414`. Then make the app's `:focus-visible` outline reach at least 3:1 against both `--surface` and `--hover`. Check that Ant Design's own button and switch outlines pick up the new token. Add an e2e test that measures the ring in both themes, so the problem can't quietly come back.

*Standard: WCAG 2.4.7 Focus Visible (AA), 1.4.11 Non-text Contrast (AA).*

## 🔴 A11Y-02 — Some text is too faint to read

**Main point: placeholders, hints, several links and the Cancel button fall below the 4.5:1 contrast minimum.**

The worst case is the "Choose a language" placeholder at **1.83:1**: light grey on white, which looks more like a watermark than text. Almost all of these colours are Ant Design defaults that were never overridden. axe flagged contrast in every one of its 36 runs, and Lighthouse flags it too.

| Text | Light | Dark | Where the colour comes from |
| --- | --- | --- | --- |
| "Choose a language" / "Choose a reading profile" placeholders | 1.83:1 | 2.24:1 | `colorTextPlaceholder` |
| Upload hint "UTF-8 · up to 5 MiB" | 3.3:1 | 4.44:1 | `colorTextDescription` |
| "Google pricing ↗" link (10 px) in the cost card | 2.57:1 | 1.85:1 | `--accent` on `--hover` |
| "Cancel translation" button text | 3.26:1 | 4.34:1 | `colorError` `#ff4d4f` |
| Reviewers Guide external links | 4.1:1 | 3.55:1 | Ant Design's default blue `colorLink` instead of the app's green |
| Reviewers Guide sample note | 3.36:1 | — | `colorTextDescription` |
| REVIEWERS GUIDE header button while on the guide | — | 3.16:1 | `aria-current` styling |

Two items are allowed under WCAG: the placeholder of a *disabled* select, and the decorative "Aa" symbol in the empty state, which is `aria-hidden`.

**Why it happens:** the theme overrides only the brand colour, so the other text colours keep Ant Design's defaults. Ant Design also derives the light `--hover` background from the dark green seed, which produces a mid-tone (`#9ca69d`) that works poorly as a background behind text.

**Fix:** in `frontend/src/app/theme.ts`, set `colorTextPlaceholder`, `colorTextDescription`, `colorLink` (set it to the app green), `colorError` and `colorPrimaryBg`, with separate light and dark values. Then re-run axe. It is one file, and it fixes most of this table along with much of A11Y-01.

*Standard: WCAG 1.4.3 Contrast (Minimum) (AA).*

## 🔴 A11Y-03 — Screen readers pronounce translations as English

**Main point: translated subtitles have no `lang` attribute, so assistive technology treats Mongolian or Spanish text as English.**

The page declares `lang="en"`, and every translated cue inherits it. A screen reader that reaches "Сайн уу" applies English pronunciation rules to Cyrillic. In the edit box, the browser also applies English spell-checking and hyphenation. Translations are the main thing this app produces, so this affects the central task.

**Fix:** add `lang={language}` to the translated `SubtitleText` and the edit `TextArea` in `CueRow`. The target code is already available in `useTranslator`. Optionally add it to the language name in the column heading too. A one-line unit test can guard it.

*Standard: WCAG 3.1.2 Language of Parts (AA).*

## 🟠 A11Y-04 — The logo button's hidden name doesn't match its visible text

**Main point: the button shows "SRT Translator", but its accessible name is "Reset translator and return home".**

Voice-control users click things by saying what they see. Saying "click SRT Translator" fails here, because that phrase isn't part of the button's name. On the guide page the name is "Return to translator", which has the same problem. axe flagged this in all 36 runs, and Lighthouse flags it too.

**Fix:** start the label with the visible words, for example `"SRT Translator – reset workspace"` and `"SRT Translator – back to translator"`.

*Standard: WCAG 2.5.3 Label in Name (A).*

## 🟠 A11Y-05 — The progress bar has no name

**Main point: a screen reader announces "progress bar, 100" without saying what is progressing.**

The bar (`role=progressbar`, `aria-valuenow=100`) has no `aria-label` or `aria-labelledby`.

**Fix:** pass `aria-label="Translation progress"` to `<Progress>` in `App.tsx`. Then check the DOM to confirm that Ant Design forwards the label to the element with the progressbar role.

*Standard: WCAG 4.1.2 Name, Role, Value (A).*

## 🟠 A11Y-06 — Editing a cue sends keyboard focus to the top of the page

**Main point: after pressing Edit, Save or Cancel, keyboard focus lands on the page body.**

The button you pressed disappears: Edit is replaced by the text box, and Save and Cancel are replaced by the text. The browser has nowhere left to put focus, so it falls back to `<body>`. A keyboard user reviewing a 461-cue file would have to find their place again after every edit.

**Fix:** move focus into the text box when editing starts (`autoFocus` works). After saving or cancelling, return focus to that cue's Edit button with a ref. Add an e2e test that checks `document.activeElement` at each step.

*Standard: WCAG 2.4.3 Focus Order (A).*

## 🟠 A11Y-07 — A screen reader may read the clock aloud every second

**Main point: the job summary is a live region, and it contains a ticking timer.**

A live region (`aria-live="polite"`) tells screen readers to announce changes inside it. The elapsed clock changes every second, so a screen reader may keep announcing the time throughout a translation. Useful updates, such as progress, cooldowns and failures, get lost among the clock announcements. This needs confirming with a real screen reader, which this audit did not use.

**Fix:** keep only one short sentence in the live region, such as "12 of 51 cues complete", "Cooldown until 14:05" or "Translation failed", and update it only when it changes. Move the clock and counters outside the live region, or mark them `aria-hidden`.

*Standard: related to WCAG 4.1.3 Status Messages (AA) and 2.2.4 Interruptions (AAA).*

## 🟠 A11Y-08 — Every cue is a landmark and two tab stops

**Main point: each cue registers as its own page landmark and adds two tab stops, which hides the page's real structure.**

Screen-reader users move around a page by jumping between landmarks such as the header, sidebar and main content. Here every cue row is a `<section aria-label="Cue N">`, so the landmark list fills up with "Cue 1, Cue 2, Cue 3…". Keyboard users get two tab stops per cue, one for each card. The cards carry an `aria-label` on a plain `div`, which screen readers don't reliably announce. Because the list is virtualized, assistive technology also can't tell how many cues there are or where the current one sits.

**Fix:** keep the focus highlight that FR-036 requires, and change the semantics:

- Make the list `role="list"`, and each row `role="listitem"` with `aria-setsize` and `aria-posinset`.
- Give each row a single tab stop, either a labelled `role="group"` or simply the Edit button.
- Remove `aria-label` from cards that have no role.

*Standard: best practice; axe `aria-prohibited-attr` (needs review).*

## 🟡 A11Y-09 — The sticky heading covers part of the focused cue

**Main point: when you Shift+Tab upward, the sticky "Subtitle preview" heading covers more than half of the cue you land on.**

We measured 56 px of a 99 px card hidden under the heading. Part of the card is still visible, so this passes the AA rule (2.4.11) and fails the stricter AAA rule (2.4.12).

**Fix:** set `scroll-padding-top` on `.content` to the heading's height.

## 🟡 A11Y-10 — Important details are the smallest text on the page

**Main point: cost, timing and cue details are shown in 10–11 px grey text.**

In the completed state, 23 visible text elements are 10 px and 10 more are 11 px. They include the cost disclaimer, the pricing link, the Elapsed and Google requests labels, cue timecodes, group labels, column headings and help text. WCAG has no minimum font size, but small muted text is hard to read, and this is information people actually need.

**Fix:** use 12 px as the minimum for readable content and 14 px for help text.

## 🟡 A11Y-11 — No "skip to preview" link

**Main point: keyboard users must tab through the header and the whole sidebar each time they want to reach the subtitles.**

WCAG 2.4.1 is technically met because the page has landmarks. A skip link still saves real effort, and the target already exists: the preview pane has `id="main"` and `tabIndex={-1}`.

**Fix:** add a visually hidden "Skip to subtitle preview" link that appears on focus.

## ⚪ A11Y-12 · 13 · 14 — Notes

- **Uppercase in the source (A11Y-12).** "REVIEWERS GUIDE", "ORIGINAL · ENGLISH" and "TRANSLATION" are typed in capitals, and some screen readers spell short all-caps words letter by letter. CSS `text-transform: uppercase` gives the same look. FR-005 specifies the button text, so this is optional, and tests that match it by name would need updating.
- **New tabs without warning (A11Y-13).** The GitHub, pricing and guide links open in new tabs. This is not a failure. WCAG technique G201 suggests saying "(opens in a new tab)".
- **Target sizes pass, but narrowly (A11Y-14).** The theme switch is 36×16 px and passes through the spacing exception. The About button is exactly 24×24 px. Keep the 8 px gaps if the header changes.

---

## What's already good

- **Language and titles:** `<html lang="en">`, and the tab title changes between "SRT Translator" and "Reviewers Guide · SRT Translator".
- **Structure:** a sensible heading outline (H1 file picker, H2 preview, H3 empty state) and real `header`, `aside` and `main` landmarks. While the guide is open, the hidden workspace is `inert`, so it can't be reached by Tab or by a screen reader.
- **Labels:** every select is connected to a `<label>`, icon-only buttons have names, and decorative icons are hidden from screen readers.
- **Feedback:** errors use `role="alert"`, so they are announced. Cue status is written in words (Waiting, Translating, Translated, Edited, Failed) as well as shown in colour.
- **Focus moves sensibly between views:** opening the guide focuses its heading, and closing it returns focus to the preview.
- **Motion:** reduced motion turns off Ant Design's animations, and an e2e test protects that.
- **Keyboard:** no keyboard trap was found in a 20-step Tab walk. Files can be chosen by click or keyboard as well as by drag-and-drop.
- **Reflow:** no sideways scrolling at 320, 390 or 1280 px.
- **Lint:** `eslint-plugin-jsx-a11y` in strict mode found 0 issues. It can only inspect plain HTML elements, not Ant Design components.

## What this audit didn't check

- Real screen readers (VoiceOver, NVDA, TalkBack) and voice control. A11Y-07 and A11Y-08 in particular need a VoiceOver check.
- Safari and Firefox. The automated runs used Chromium only; the earlier reduced-motion fix was also checked in WebKit.
- Windows High Contrast (`forced-colors`), real 400% zoom (approximated by the 320 px check) and text-only zoom.
- How easy the Reviewers Guide is to understand.

Automated scanners catch only part of the accessibility problems a page can have, so a clean scan is not proof of conformance.

## What to do next

1. **A11Y-01 + A11Y-02:** one theme-token change in `theme.ts`, re-checked with axe in both themes.
2. **A11Y-03, 04 and 05:** three small attribute changes in `CueRow.tsx` and `App.tsx`.
3. **A11Y-06 + A11Y-07:** focus handling and a smaller live region.
4. **A11Y-08:** list semantics for the virtual list.
5. **Make it stick:** add `@axe-core/playwright` to the existing e2e tests, so CI fails on any new WCAG A/AA violation in either theme. `eslint-plugin-jsx-a11y` requires ESLint 9 or earlier, so it doesn't fit this project's ESLint 10 setup.

## How this audit was done

| Check | Tool / approach | Coverage |
| --- | --- | --- |
| Automated WCAG rules | axe-core 4.14.1 in Playwright Chromium; tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice`, plus the opt-in `label-content-name-mismatch` rule | 36 runs: 9 app states (empty, About dialog, engine picker open, file configured, translating, completed, editing, language-load error, Reviewers Guide) × light/dark × 1280/390 px |
| Live-site lab audit | Lighthouse 13.6.0, mobile and desktop | Initial page |
| JSX lint | `eslint-plugin-jsx-a11y` 6.10.2, `strict`, one-off run | `frontend/src/**/*.tsx` |
| Keyboard | Scripted Tab and Shift+Tab walks: focus order, ring contrast, focus after edit/save/cancel, overlap with sticky UI | Light and dark, 1280 px |
| Language, landmarks, live regions, text sizes | DOM inspection | Completed state, 1280 px |
| Reflow | Document width | 320, 390 and 1280 px |

All provider calls were mocked, and no paid translation was made. Focus screenshots were checked by eye. The scripts ran from a temporary folder; see [how to re-run the checks](README.md#how-to-re-run-the-checks).
