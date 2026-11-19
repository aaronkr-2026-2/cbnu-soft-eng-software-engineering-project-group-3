# Accessibility Audit — 2026-11-19

Audited commit: `2e8e68b` (`main`). The live site at `https://srt-translator-tawny.vercel.app` was serving the same build (`index-DDkVLAsC.js`, `index-DVWSKWLJ.css`) during the audit.

Standard: [WCAG 2.2](https://www.w3.org/TR/WCAG22/) Level A and AA, plus axe-core best-practice rules. The product requirement in `docs/requirements/PRODUCT_REQUIREMENTS.md` §6 already asks for "keyboard access, visible focus, non-color status, theme contrast and reduced-motion behavior". Several findings below are gaps against that requirement.

## Result

The app has a good structure. It sets the page language, uses real landmarks and headings, and labels its controls. Errors are announced, reduced motion is honoured, and the layout reflows to 320 px without horizontal scrolling. Lighthouse scores accessibility at **96/100** on both mobile and desktop.

It still **does not meet WCAG 2.2 AA**. The two largest problems are colour:

- In dark mode the keyboard focus ring is almost invisible.
- Several text colours inherited from Ant Design defaults fail the 4.5:1 contrast minimum.

Translated subtitles are also not marked with their language, so screen readers read Mongolian or Spanish text with an English voice.

| Severity | Count | IDs |
| --- | --- | --- |
| High | 3 | A11Y-01, A11Y-02, A11Y-03 |
| Medium | 5 | A11Y-04 – A11Y-08 |
| Low | 3 | A11Y-09 – A11Y-11 |
| Info | 3 | A11Y-12 – A11Y-14 |

Severity scale: **High** means a WCAG AA failure that blocks or seriously degrades a core task for a group of users. **Medium** is an A/AA failure with a workaround, or a serious usability barrier. **Low** is an AAA-level gap or a best practice. **Info** is an observation with no required change.

## Method

| Check | Tool / approach | Coverage |
| --- | --- | --- |
| Automated WCAG rules | axe-core 4.14.1 injected through Playwright Chromium; tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice`, plus the opt-in `label-content-name-mismatch` rule | 9 app states × light/dark × 1280/390 px = 36 runs. States: empty, About dialog, engine picker open, file configured, translating, completed, editing a cue, language-load error, Reviewers Guide |
| Lab audit of the live site | Lighthouse 13.6.0, mobile and desktop presets | Initial page |
| Lint for JSX accessibility | `eslint-plugin-jsx-a11y` 6.10.2 `strict` config, run once outside the project config | `frontend/src/**/*.tsx` |
| Keyboard | Scripted Tab/Shift+Tab walks that record focus order, the focus indicator and its contrast, focus after edit/save/cancel, and overlap with sticky UI | Light and dark, 1280 px |
| Language, landmarks, live regions, text sizes | DOM inspection in the completed state | 1280 px |
| Reflow | Document width at 320, 390 and 1280 px | Completed state |

All provider calls were mocked; no paid translation request was made. Screenshots of the focus states were inspected manually. The scripts lived in a temporary directory; see [How to re-run](README.md#how-to-re-run).

## Findings

### A11Y-01 · High · Dark-mode keyboard focus indicator is nearly invisible

**WCAG:** 2.4.7 Focus Visible (AA), 1.4.11 Non-text Contrast (AA).

**Evidence:** these contrast ratios were measured against the surrounding background, with focus reached by keyboard.

| Control | Light | Dark |
| --- | --- | --- |
| Buttons, theme switch (Ant Design focus outline `colorPrimaryBorder`) | 3.46:1 | **1.29:1** |
| Cue cards (`:focus-visible` outline `--accent`) | 5.95:1 | **2.73:1** |
| Link inside the cost-estimate card | **1.37:1** | **1.00:1** |
| Select fields (focused border only, no outline) | visible green border | faint dark-green border (screenshot) |

The dark theme derives `colorPrimary` `#3b5a44` and `colorPrimaryBorder` `rgb(34,45,37)` from the seed `#42664d`. Both are close to the `#141414` surface. The estimate card's background is `--hover` (`colorPrimaryBg`), and the focus ring is drawn in nearly the same colour.

**Impact:** keyboard-only users cannot see where they are in dark mode, which is the OS default for many users.

**Fix:** give dark mode its own lighter primary and focus colour. For example, set `colorPrimary` to around `#6fa07c` (6.1:1 on `#141414`) when `dark` is true. Also make the app's `:focus-visible` outline use a colour that reaches at least 3:1 against both `--surface` and `--hover`. Verify Ant Design's own `outline` on `.ant-btn`/`.ant-switch` picks up the new token. Add an e2e assertion that measures the focus-ring contrast in both themes.

### A11Y-02 · High · Text colours below the 4.5:1 contrast minimum

**WCAG:** 1.4.3 Contrast (Minimum) (AA). axe reported this in all 36 runs, and Lighthouse also reports it.

| Element | Light | Dark | Source of colour |
| --- | --- | --- | --- |
| Select placeholders "Choose a language" / "Choose a reading profile" | 1.83:1 | 2.24:1 | Ant Design `colorTextPlaceholder` |
| Upload hint "UTF-8 · up to 5 MiB" | 3.3:1 | 4.44:1 | `colorTextDescription` |
| "Google pricing ↗" link (10 px) in the cost card | 2.57:1 | 1.85:1 | `--accent` on `--hover` |
| "Cancel translation" (danger button text) | 3.26:1 | 4.34:1 | `colorError` `#ff4d4f` |
| Reviewers Guide external links (`Typography.Link`) | 4.1:1 | 3.55:1 | Ant Design default blue `colorLink`, not the app accent |
| Reviewers Guide sample note | 3.36:1 | — | `colorTextDescription` |
| REVIEWERS GUIDE header button while on the guide | — | 3.16:1 | `aria-current` styling |

Two related items are exempt and are listed only for completeness. The placeholder of a *disabled* Select falls under the inactive-component exception. The decorative "Aa" empty-state symbol is `aria-hidden` and falls under the decoration exception.

**Root cause:** most failures are Ant Design defaults that were never overridden. The light `--hover` colour (`#9ca69d`) is also a mid-tone, because Ant Design derives the palette from a dark green seed.

**Fix:** override `colorTextPlaceholder`, `colorTextDescription`, `colorLink` (set it to the app accent), `colorError` and `colorPrimaryBg` in `frontend/src/app/theme.ts`, with separate light and dark values. Re-run axe afterwards. The tokens live in one file, so this is a small change.

### A11Y-03 · High · Translated text is not marked with its language

**WCAG:** 3.1.2 Language of Parts (AA).

**Evidence:** in the completed state, every `.translated-card .subtitle-text` inherited `lang="en"` from `<html>`. The edit `TextArea` has no `lang` attribute either.

**Impact:** translations are the app's main output. Screen readers pronounce them with English rules, and browsers apply English hyphenation and spell-checking to Mongolian or Spanish text.

**Fix:** add `lang={language}` to the translated `SubtitleText` and the edit `TextArea` in `CueRow` (the target code is already known in `useTranslator`). Optionally add it to the language name in the column heading. Add a unit test asserting the attribute.

### A11Y-04 · Medium · Brand button's name does not contain its visible text

**WCAG:** 2.5.3 Label in Name (A). axe reported this in 36/36 runs, and Lighthouse also flags it.

**Evidence:** the button shows "SRT Translator" but its `aria-label` is "Reset translator and return home". On the guide it is "Return to translator".

**Impact:** a speech-input user saying "click SRT Translator" cannot activate it.

**Fix:** start the label with the visible text, for example `aria-label="SRT Translator – reset workspace"` (and "SRT Translator – back to translator" on the guide).

### A11Y-05 · Medium · Progress bar has no accessible name

**WCAG:** 4.1.2 Name, Role, Value (A). axe rule `aria-progressbar-name`, 16 runs.

**Evidence:** `div.ant-progress[role=progressbar][aria-valuenow=100]` has no `aria-label` or `aria-labelledby`.

**Fix:** pass `aria-label="Translation progress"` to `<Progress>` in `App.tsx`. Verify in the DOM that Ant Design forwards it to the `role=progressbar` element.

### A11Y-06 · Medium · Keyboard focus is lost when editing a cue

**WCAG:** 2.4.3 Focus Order (A).

**Evidence:** pressing Enter on "Edit cue 1" moved `document.activeElement` to `BODY`. "Cancel edit" and "Save" did the same, because the button that had focus unmounts.

**Impact:** keyboard and screen-reader users must navigate back from the top of the page after every edit. Reviewing a 461-cue file this way is impractical.

**Fix:** focus the `TextArea` when editing starts (for example `autoFocus`). After saving or cancelling, return focus to that cue's Edit button with a ref and an effect. Add an e2e test that checks `document.activeElement` after each step.

### A11Y-07 · Medium · The live region announces a ticking clock

**WCAG:** related to 4.1.3 Status Messages (AA) and 2.2.4 Interruptions (AAA).

**Evidence:** `.job-summary` has `aria-live="polite"` and contains the elapsed-time clock, which updates every second. It also contains the progress percentage, request count and timestamps.

**Impact:** while a job runs, screen readers may keep announcing the time. That drowns out useful updates and makes the page hard to use. This needs confirming with a real screen reader; it was not tested with one.

**Fix:** keep only a short status sentence in the live region (for example "12 of 51 cues complete", "cooldown until 14:05", "translation failed"), updated when it changes. Move the clock and counters outside the live region or mark them `aria-hidden`.

### A11Y-08 · Medium · Each cue is a landmark plus two tab stops

**WCAG:** best practice; axe `aria-prohibited-attr` (needs review).

**Evidence:**

- Every `CueRow` is a `<section aria-label="Cue N">`, which exposes a *region landmark* per cue. The completed state listed `header, aside, main, header` followed by one `section` per cue.
- Both cards in a row are `tabIndex={0}` with an `aria-label` on a role-less `div`. That gives 2.0 tab stops per cue in the measurements. Screen readers do not reliably announce an `aria-label` on a generic `div`.
- The list is virtualized, so assistive technology cannot tell how many cues exist or where the current one is.

**Fix:** keep the focus highlight required by FR-036, but:

- Use `role="list"` on `.virtual-cue-list` and `role="listitem"` with `aria-setsize`/`aria-posinset` on each row, instead of a named `section`.
- Make each row a single tab stop that has a role, such as `role="group"` with the label, or rely on the Edit button as the stop.
- Drop `aria-label` from role-less cards.

### A11Y-09 · Low · Sticky preview header covers the focused cue

**WCAG:** passes 2.4.11 Focus Not Obscured (Minimum) (AA) because the card is never fully hidden. Fails 2.4.12 (AAA).

**Evidence:** after Shift+Tab, the focused card's top was at 52 px while the sticky heading ended at 108 px, so 56 px of the 99 px card was covered.

**Fix:** set `scroll-padding-top` on `.content` to the heading height.

### A11Y-10 · Low · Much secondary text is 10–11 px

**Evidence:** in the completed state, 23 visible text elements were 10 px and 10 were 11 px. They include the cost disclaimer and pricing link, the Elapsed/Google requests labels, cue time metadata, group labels, column headings and help text. Most also use the muted colour.

**Impact:** no WCAG criterion sets a minimum size, but tiny muted text is hard to read and is often the information users need (cost, timing).

**Fix:** use 12 px as the minimum for readable content and 14 px for help text.

### A11Y-11 · Low · No "skip to preview" link

**WCAG:** 2.4.1 Bypass Blocks (A) is met through landmarks (`header`, `aside`, `main`).

**Detail:** keyboard users still tab through 5 header controls and the sidebar before reaching the preview. The preview pane already has `id="main"` and `tabIndex={-1}`.

**Fix:** add a visually hidden link, shown on focus, that targets `#main`.

### A11Y-12 · Info · Uppercase strings in source

"REVIEWERS GUIDE", "ORIGINAL · ENGLISH" and "TRANSLATION" are typed in capitals. Some screen readers spell short all-caps words letter by letter. FR-005 names the button text, so this is noted rather than required. CSS `text-transform: uppercase` would give the same look with normal-case accessible names. Tests that match the name would need updating.

### A11Y-13 · Info · External links open new tabs without warning

The GitHub, pricing and guide links use `target="_blank"`. This is not a failure. WCAG technique G201 suggests adding "(opens in a new tab)" to the accessible name or as visible text.

### A11Y-14 · Info · Target sizes pass, but narrowly

axe's `target-size` (2.5.8, AA) check passed. The theme switch (36×16 px) passes through the spacing exception, and the About button is exactly 24×24 px. Keep the 8 px gaps if the header changes.

## What passed

- `<html lang="en">`. `document.title` changes between "SRT Translator" and "Reviewers Guide · SRT Translator".
- Heading outline: H1 "Select your English subtitle", H2 "Subtitle preview", H3 empty-state title. The guide has its own H1–H3.
- Landmarks: `header`, `aside` ("Translation controls") and `main`. The hidden workspace is `inert` and `aria-hidden` while the guide is open, so it leaves the tab order and accessibility tree.
- Every Select is labelled through `<label htmlFor>` → `role=combobox`. Icon-only buttons have names, and decorative icons are `aria-hidden`.
- Errors use Ant Design `Alert` (`role=alert`). Cue edit errors use `role="alert"`.
- Status is shown with text as well as colour (Tag text: Waiting/Translating/Translated/Edited/Failed).
- Focus moves to the guide heading when the guide opens and back to the preview when it closes.
- Reduced motion: the Ant Design `motion` token is disabled, and an e2e test guards it.
- No keyboard trap was found in a 20-step Tab walk. Focus cycles through the header, upload area, the three pickers and the empty-state button.
- No horizontal scroll at 320, 390 or 1280 px.
- File selection works by click and keyboard as well as drag-and-drop (2.5.7 Dragging Movements).
- `eslint-plugin-jsx-a11y` (strict): 0 findings. It can only inspect DOM elements, not Ant Design components.
- Lighthouse accessibility: 96 (mobile and desktop). The only failed audits are colour contrast and label-in-name.

## Not covered

- Real screen readers (VoiceOver, NVDA, TalkBack) and voice control. A11Y-07 and A11Y-08 need a VoiceOver check.
- Safari and Firefox. The automated runs used Chromium; the earlier reduced-motion work covered WebKit.
- Windows High Contrast / `forced-colors`, 400% browser zoom on a real desktop (approximated by the 320 px reflow check) and text-only zoom.
- Cognitive-accessibility review of the Reviewers Guide content.

An automated scan finds roughly a third of WCAG issues. A clean axe run is not proof of conformance.

## Recommended order of work

1. A11Y-01 and A11Y-02 together: one theme-token change in `theme.ts`, re-checked with axe in both themes.
2. A11Y-03, A11Y-04 and A11Y-05: small attribute changes in `CueRow.tsx` and `App.tsx`.
3. A11Y-06 and A11Y-07: focus management and a dedicated status region.
4. A11Y-08: list semantics for the virtual list.
5. Add `@axe-core/playwright` to the existing e2e suite, so CI fails on new WCAG A/AA violations in both themes. `eslint-plugin-jsx-a11y` declares ESLint ≤ 9 as its peer, so it does not fit the project's ESLint 10 setup.
