# Audits

*Three audits of SRT Translator as of 2026-11-19 (commit `2e8e68b`): can everyone use it, is it safe, and is the code in good shape?*

Each report opens with a short summary and an at-a-glance table. Every finding then starts with its **main point**, followed by the details and the fix. No application code was changed by these audits.

## Start here

| Report | In one sentence | Biggest issue |
| --- | --- | --- |
| ♿ [Accessibility](ACCESSIBILITY_AUDIT_2026-11-19.md) | Good structure and a Lighthouse score of 96, but not yet WCAG 2.2 AA. | In dark mode, keyboard users can't see the focus ring. |
| 🔒 [Security](SECURITY_AUDIT_2026-11-19.md) | The API key is well protected, but nothing verified limits the spending. | The public gateway is on with no verified rate limit or quota cap. |
| 🧹 [Code quality](CODE_QUALITY_AUDIT_2026-11-19.md) | A clean, well-tested core, but some of the code around it has grown too large. | Limits are defined in two places, and the gateway isn't type-checked. |

## The three things to do first

1. **Protect the bill (SEC-01).** Confirm that the Vercel rate limit and the Google quota caps are configured, or set `TRANSLATION_GATEWAY_ENABLED=false` until they are.
2. **Fix the colours (A11Y-01, A11Y-02).** One theme-token change in `theme.ts` fixes most of the focus-ring and text-contrast failures in both themes.
3. **Close the cross-site hole (SEC-02).** Two header checks in the gateway adapter, so that other websites can't use their visitors' browsers to send requests.

**Update 2026-12-07:** SEC-02 (cross-site requests) and SEC-06 (Google timeout, language-list caching) are fixed in code on branch `fix/music-symbols-and-gateway-checks`, with tests. They take effect once deployed. The other findings are still open.

## Benchmarks

- **Accessibility:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/) Level A and AA, plus axe-core best practices.
- **Security:** [OWASP Top 10:2025](https://top10.owasp.org/2025/0x00_2025-Introduction), [OWASP API Security Top 10:2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/) and [OWASP ASVS 5.0.0](https://owasp.org/www-project-application-security-verification-standard/).
- **Code quality:** the project's own `docs/DEVELOPMENT_RULES.md`, React's component and hook guidance, and typescript-eslint `strictTypeChecked` as a reference.

Earlier audits: [security and privacy, 2026-10-29](SECURITY_AUDIT_2026-10-29.md) and [code and documentation, 2026-10-08](CODE_AUDIT_2026-10-08.md).

## Tools used

All of these ran from a temporary folder, so none of them were added to `package.json`:

- axe-core 4.14.1 through Playwright Chromium 1.63
- Lighthouse 13.6.0
- eslint-plugin-jsx-a11y 6.10.2
- knip 6.46.1
- jscpd 5.4.3
- `@vitest/coverage-v8` 5.0.1
- `npm audit` (npm 11.20)
- the GitHub API (read-only)

The project's own checks supplied the baseline. Browser runs used a mocked translation provider. Against the live site, only read-only or zero-cost requests were sent.

## How to re-run the checks

```sh
npm run check && npm run test:e2e                     # project baseline
npm audit --package-lock-only                         # all dependencies
npm audit --package-lock-only --omit=dev              # production dependencies only
npx knip                                              # unused files, exports, dependencies
npx jscpd frontend/src backend/server api scripts --min-tokens 40
npx lighthouse https://srt-translator-tawny.vercel.app/ --preset=desktop --view
curl -sSI https://srt-translator-tawny.vercel.app/    # security headers
```

Coverage needs `@vitest/coverage-v8` installed at the same version as Vitest:

```sh
npx vitest run --coverage --coverage.include='frontend/src/**' --coverage.include='backend/server/**'
```

To keep accessibility checked on every change, add `@axe-core/playwright` to the existing browser tests. Run it in both colour schemes and fail the build on WCAG A/AA violations. That replaces the one-off axe script used for this audit.

## Earlier audits

- [Public-repository security and privacy review](SECURITY_AUDIT_2026-10-29.md), 2026-10-29.
- [Code and deployment audit](CODE_AUDIT_2026-10-08.md), 2026-10-08.
- [Requirements revision audit](REQUIREMENTS_REVISION_AUDIT.md).
- [English → Mongolian subtitle spot check](MONGOLIAN_SUBTITLE_REVIEW_2026-10-09.md), 2026-10-09.
