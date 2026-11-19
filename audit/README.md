# Audits

These are point-in-time audits of commit `2e8e68b`, dated 2026-11-19. Each report lists its evidence, its severity scale, what it did not cover and a recommended order of work. No application code was changed by these audits.

| Report | Benchmark | Headline |
| --- | --- | --- |
| [Accessibility](ACCESSIBILITY_AUDIT_2026-11-19.md) | WCAG 2.2 A/AA, axe-core best practices | Lighthouse 96; not yet AA: dark-mode focus ring, Ant Design default text contrast, translated text lacks `lang` |
| [Security](SECURITY_AUDIT_2026-11-19.md) | OWASP Top 10:2025, OWASP API Security Top 10:2023, ASVS 5.0 | Key handling sound; the public gateway is enabled without verified spending limits; dev dependencies have 15 advisories (production 0) |
| [Code quality](CODE_QUALITY_AUDIT_2026-11-19.md) | Project development rules, React guidance, typescript-eslint strict (reference) | All checks green, core logic 97–100% covered, < 1% duplication; large `App.tsx`/hook, duplicated limits, untyped gateway, 857 kB bundle |

Earlier audits: [security and privacy, 2026-10-29](../SECURITY_AUDIT.md) and [code and documentation, 2026-10-08](../docs/audits/CODE_AUDIT_2026-10-08.md).

## Tools used

All tools ran from a temporary directory, so none were added to `package.json`:

- axe-core 4.14.1 through Playwright Chromium 1.63
- Lighthouse 13.6.0
- eslint-plugin-jsx-a11y 6.10.2
- knip 6.46.1
- jscpd 5.4.3
- `@vitest/coverage-v8` 5.0.1
- `npm audit` (npm 11.20)
- the GitHub API (read-only)

The project's own checks (`npm run format:check`, `npm run check`, `npm run test:e2e`) supplied the baseline. Provider calls in the browser runs were mocked. Against the live site, only read-only or zero-cost requests were sent.

## How to re-run

```sh
npm run check && npm run test:e2e                     # project baseline
npm audit --package-lock-only                         # all dependencies
npm audit --package-lock-only --omit=dev              # production dependencies
npx knip                                              # unused files, exports, dependencies
npx jscpd frontend/src backend/server api scripts --min-tokens 40
npx lighthouse https://srt-translator-tawny.vercel.app/ --preset=desktop --view
curl -sSI https://srt-translator-tawny.vercel.app/    # security headers
```

Coverage needs `@vitest/coverage-v8` at the same version as Vitest:

```sh
npx vitest run --coverage --coverage.include='frontend/src/**' --coverage.include='backend/server/**'
```

To keep accessibility checked on every change, add `@axe-core/playwright` to the existing e2e suite. Run it in both colour schemes and fail on WCAG A/AA violations. This replaces the one-off axe script used for this audit.
