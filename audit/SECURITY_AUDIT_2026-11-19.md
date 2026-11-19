# Security Audit — 2026-11-19

Audited commit: `2e8e68b` (`main`). Live deployment: `https://srt-translator-tawny.vercel.app`, which was serving the same build during the audit.

This audit is a follow-up to the [2026-10-29 security and privacy audit](../SECURITY_AUDIT.md). That report remains the record for Git history, personal data and the accepted identity disclosures. This report covers the application, the gateway, the deployment and the dependencies as they are now.

Frameworks:

- [OWASP Top 10:2025](https://top10.owasp.org/2025/0x00_2025-Introduction)
- [OWASP API Security Top 10:2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/) (the gateway is a public API)
- [OWASP ASVS 5.0.0](https://owasp.org/www-project-application-security-verification-standard/) (Level 1 requirements that apply to an app without accounts)

## Result

The credential boundary holds:

- The Google key exists only on the server.
- It is absent from the browser bundle.
- Errors returned to the browser are sanitized.
- Subtitle markup is parsed strictly and rendered as text.

No injection, XSS or secret-exposure issue was found.

**The main risk is cost abuse.** The production gateway is **switched on**, and anyone on the internet can use it to spend the owner's Google Cloud budget. No limit in the repository stops that. The owner-side controls that AGENTS.md requires before enabling the gateway (an owner allowance, a Vercel Firewall rate limit, and Google budget/quota caps) are not recorded anywhere. The audit could not see them, so this report treats them as unverified.

| Severity | Count | IDs |
| --- | --- | --- |
| High | 1 | SEC-01 |
| Medium | 3 | SEC-02, SEC-03, SEC-04 |
| Low | 3 | SEC-05, SEC-06, SEC-07 |
| Info | 2 | SEC-08, SEC-09 |

## Method

| Area | Approach |
| --- | --- |
| Source review | Read all production code: `backend/server/*.mjs`, `api/**/*.mjs`, `frontend/src/**`, `vite.config.ts`, `vercel.json` and the CI workflow. Grepped for dangerous sinks (`dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, browser storage, `postMessage`, `import.meta.env`). |
| Live deployment | Six read-only or zero-cost requests: `GET /`, `GET /api/translation/languages`, an empty `POST /api/translation` with body `{}` (rejected before any Google call), a cross-origin `text/plain` POST with body `{}`, a CORS preflight, and `GET` on the POST route. Probed paths that should not be served. Read the response headers. **No translation was sent to Google.** |
| Lighthouse 13.6.0 | Best-practices category, including the CSP, origin-isolation and Trusted Types checks. |
| Dependencies | `npm audit --package-lock-only` for all dependencies and with `--omit=dev`. Counted packages with install scripts. |
| Secrets | Grepped `dist/` for key markers. Scanned lines added since the previous audit's baseline (`a601f65..HEAD`, 5 commits) and all tracked files for Google, GitHub, AWS, Slack and OpenAI key patterns and private-key blocks. |
| Repository settings | Read `security_and_analysis` through the GitHub API for the course repository and the deploying fork. |

## Findings

### SEC-01 · High · Public translation gateway is enabled with no verified spending limit

**OWASP:** API4:2023 Unrestricted Resource Consumption, API6:2023 Unrestricted Access to Sensitive Business Flows, A06:2025 Insecure Design.

**Evidence:**

- `POST /api/translation` with body `{}` returned **HTTP 400 `invalid_request`**. The handler calls `ensureGatewayEnabled()` before validating the body (`translationGateway.mjs:177-186`). A disabled deployment (`VERCEL=1` without `TRANSLATION_GATEWAY_ENABLED=true`) returns **503 `gateway_disabled`**. So production has the flag set to `true`.
- The gateway has no authentication, per-IP or per-day limit, or allowance counter (`translationGateway.mjs`, `vercelAdapter.mjs`). The browser's sequential scheduling and retry limits are client-side only, and a script bypasses them.
- `PROJECT_STATE.md` lists "the owner budget/allowance, Vercel Firewall rate limit … and the project's actual Google quota settings" as outstanding. This audit has no access to the Vercel or Google dashboards.

**Impact:** a single accepted NMT request can carry up to 100,000 bytes. At the $20 per million characters list price, that is up to about **$2 per request**. One hundred scripted requests would cost about $200. The real ceiling is whatever Google quota cap the owner has configured, and a budget *alert* does not stop spending.

**Fix (owner actions first):**

1. Confirm in the Vercel dashboard that a Firewall rate-limit rule covers `/api/translation` and `/api/translation/languages`.
2. In Google Cloud, set hard quota caps (characters per minute and per day) for the Translation API. Add budget alerts for the project.
3. Restrict the API key to the Cloud Translation API only (an API restriction, not a website restriction).
4. Record the evidence in `PROJECT_STATE.md`, as AGENTS.md requires.
5. If any of these cannot be confirmed, set `TRANSLATION_GATEWAY_ENABLED=false` until they can.
6. In code, consider a server-side daily allowance (a small counter in Vercel KV/Upstash) and Vercel's bot protection on the POST route.

### SEC-02 · Medium · Other websites can make visitors' browsers spend the quota

**OWASP:** A01:2025 Broken Access Control (cross-site request forgery is mapped here).

**Evidence:** a `POST /api/translation` with `Origin: https://evil.example`, `Content-Type: text/plain` and body `{}` was parsed and validated, and returned 400 `invalid_request`. With a valid body it would be forwarded to Google. `readRequestJson()` ignores `Content-Type` and `Origin`. A `text/plain` POST is a CORS *simple request*, so browsers send it cross-site without a preflight. Any web page can therefore trigger paid translations from its visitors' browsers.

**Impact:** the attack traffic comes from many visitors' IP addresses. A per-IP Firewall rate limit (the main control in SEC-01) becomes much less effective.

**Fix:** in `vercelAdapter.mjs` (and the local `index.mjs`), reject POSTs whose `Content-Type` is not `application/json` with 415. The app already sends that header, and a cross-site JSON request needs a CORS preflight, which already fails with 405. Also reject requests whose `Sec-Fetch-Site` header is present and not `same-origin`, with 403. Add tests for both cases.

### SEC-03 · Medium · Browser security headers are missing

**OWASP:** A02:2025 Security Misconfiguration. Lighthouse reports "No CSP found in enforcement mode" and "No COOP header".

**Evidence:** response headers for `/`:

| Header | Present |
| --- | --- |
| `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` | Yes (Vercel default) |
| `Content-Security-Policy` | No |
| `X-Content-Type-Options: nosniff` | No |
| `X-Frame-Options` / CSP `frame-ancestors` | No |
| `Referrer-Policy` | No |
| `Permissions-Policy` | No |

**Impact:** these are defence-in-depth controls. React text rendering and the strict markup grammar already prevent known XSS paths, and the site has no login for clickjacking to target. A CSP would still contain any future injection bug or a compromised dependency.

**Fix:** add a `headers` block to `vercel.json`. Ship the CSP as `Content-Security-Policy-Report-Only` first. Ant Design injects `<style>` elements, so `style-src` needs `'unsafe-inline'` (or a nonce setup). The built `index.html` has no inline scripts.

```json
"headers": [
  {
    "source": "/(.*)",
    "headers": [
      { "key": "Content-Security-Policy-Report-Only", "value": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" },
      { "key": "X-Content-Type-Options", "value": "nosniff" },
      { "key": "X-Frame-Options", "value": "DENY" },
      { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
      { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" }
    ]
  }
]
```

Check the browser console in light and dark themes, on the guide, and during a mocked translation before switching the CSP to enforcing. Revisit `geolocation=()` if the open telemetry decision ever chooses browser location.

### SEC-04 · Medium · Development dependency advisories grew from 6 to 15 packages

**OWASP:** A03:2025 Software Supply Chain Failures.

**Evidence:** `npm audit --package-lock-only` reports **15 affected packages: 4 high, 11 moderate, 0 critical**. All are development-only. `npm audit --omit=dev` reports **0**. Each fix is available as a non-major update:

| Package (locked) | Severity | Fixed by |
| --- | --- | --- |
| `vite` 8.3.0 | High: dev-server file exposure, cross-origin script execution through custom middleware, `launch-editor` command issues ([GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22), [GHSA-9jrq-w75r-8gcw](https://github.com/advisories/GHSA-9jrq-w75r-8gcw)) | `vite` ≥ 8.3.8 |
| `undici` (transitive) | High: eight advisories, including [TLS validation bypass](https://github.com/advisories/GHSA-2m5v-pch6-74hx) | ≥ 8.12.2 (lockfile refresh) |
| `source-map-js` (transitive) | High: [event-loop DoS](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) | ≥ 1.2.2 |
| `zod` (transitive) | High: [memory exhaustion](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) | ≥ 4.6.6 |
| `vitest` / `@vitest/mocker` 5.0.1 | Moderate: [code injection through mock registration](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) | `vitest` ≥ 5.1.1 |
| `typescript-eslint` 8.70.0 and its 5 sub-packages, `eslint` 10.10.0, `@eslint/config-array`, `minimatch` | Moderate: [minimatch ReDoS](https://github.com/advisories/GHSA-g3hv-75wg-m249) | `typescript-eslint` 8.73.0, `eslint` 10.15.0 |

The 2026-10-29 audit recorded the first six and left them open. The Vite advisories matter on developer machines while `npm run dev` is running, even though the dev server binds to `localhost`.

**Fix:** one focused update commit: bump `vite`, `vitest`, `eslint` and `typescript-eslint` to the versions above, then run `npm update` for the transitive packages. Re-run `npm run check`, `npm run test:e2e` and `npm audit`.

### SEC-05 · Low · Repository security automation is off on the course repository

**OWASP:** A03:2025.

**Evidence:**

| Setting | Course repo (`aaronkr-2026-2/…`, public) | Deploying fork (`nmka55/srt-translator`, public) |
| --- | --- | --- |
| Secret scanning | disabled | enabled |
| Push protection | disabled | enabled |
| Dependabot alerts | enabled | — |
| Dependabot security updates | disabled | disabled |
| `.github/dependabot.yml`, CodeQL workflow | none | none |

**Fix:** enable secret scanning, push protection and Dependabot security updates where you have admin rights; the course organization may need to do it. Add a `dependabot.yml` covering `npm` and `github-actions` (the CI actions are already SHA-pinned, so Dependabot can keep the pins current).

### SEC-06 · Low · Upstream calls have no server timeout or response bound, and languages are never cached

**OWASP:** A10:2025 Mishandling of Exceptional Conditions, API4:2023.

**Evidence:**

- `google()` in `translationGateway.mjs:121-128` calls `fetch` without a signal and buffers `response.json()` with no size limit. The 2026-10-29 audit noted this and it is still open.
- `/api/translation/languages` calls Google on **every page load** and returns `Cache-Control: no-store` (live response header `x-vercel-cache: MISS`).

**Fix:**

- Pass `signal: AbortSignal.timeout(25_000)` (below the 30 s `maxDuration`) and map timeouts to a sanitized 504.
- Serve languages with `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800`. The list rarely changes, and caching removes upstream traffic that abusers or crawlers could otherwise generate.

### SEC-07 · Low · Gateway code is not type-checked

**Evidence:** `tsconfig.json` includes only `frontend/` and the root config files. The security-relevant `backend/server/*.mjs` and `api/**/*.mjs` are plain JavaScript without `// @ts-check`. A strict `checkJs` run reports 37 errors, mostly implicit `any`, and one possibly-undefined `request.url` in `index.mjs:41`. Unit tests cover 83% of `translationGateway.mjs` lines. The local server `index.mjs` has 0% unit coverage. See CQ-04 in the [code quality audit](CODE_QUALITY_AUDIT_2026-11-19.md).

**Fix:** add JSDoc types and `checkJs`, as described in the code quality audit.

### SEC-08 · Info · No abuse visibility

**OWASP:** A09:2025 Security Logging & Alerting Failures.

The gateway logs only upstream failures (status and category). That is appropriate for privacy: no subtitle text or key is logged. But nothing records request volume or alerts on unusual use. Use Google budget alerts plus Vercel usage notifications or Observability to detect SEC-01 abuse early. Do not log subtitle text or client IPs beyond what the platform already keeps. Telemetry retention is still an open decision.

### SEC-09 · Info · TLLM prompt injection has limited impact

**OWASP:** LLM01 Prompt Injection ([OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/)).

Subtitle text is untrusted input to Google's Translation LLM. A crafted subtitle could change the wording of its own translation. Several controls limit the impact:

- Output is validated: count, IDs, balanced `<i>/<b>/<u>` only, unchanged brackets and music symbols, non-empty.
- Output is rendered as React text.
- The output goes only into the visitor's own file.

No change is needed.

## Verified controls

| Control | Evidence |
| --- | --- |
| Key never reaches the browser | Key is read from the server environment and sent in the `x-goog-api-key` header (`translationGateway.mjs:115-127`). `dist/assets/*.js` has 0 matches for `AIza`, `x-goog-api-key` or `GOOGLE_CLOUD`. Vite `envDir: false`. `server.fs.deny` covers `.env*`. |
| No secrets in new commits | 0 credential-pattern hits in lines added since `a601f65` and in tracked files. Only `.env.example` is tracked. |
| Sanitized errors | The browser receives only "Translation gateway request failed." plus an allowlisted category. Logs contain only the status and category. |
| Input validation | Model allowlist, `target` matches `^[a-zA-Z-]{2,20}$`, 1–128 non-empty strings, TLLM ≤ 30,000 code points, 100,000-byte body checked while streaming (413), method allowlist (405). |
| No XSS sinks | No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, browser storage or `postMessage` in production source. Subtitle markup uses an attribute-free `<i>/<b>/<u>` grammar. Provider HTML entities are decoded once and re-validated. |
| Safe fetch defaults | `credentials: 'omit'`, `cache: 'no-store'`, `redirect: 'error'`, a 15 s client timeout and cancellation. |
| Download safety | Output filenames strip control characters and `\ / : * ? " < > \|`. The language suffix is restricted to `[a-zA-Z0-9-]`. |
| External links | All `target="_blank"` links use `rel="noopener noreferrer"`. |
| Nothing extra is served | `/.env`, `/.git/config`, the archived MVP HTML and `*.js.map` return 404. `check:build` rejects source maps, key markers and legacy endpoints. |
| Transport | HSTS with `preload` from Vercel. API responses are `no-store`. |
| CI | Actions pinned to commit SHAs. `permissions: contents: read`. Only `fsevents` (an optional macOS dependency) has an install script. |
| Production dependencies | `npm audit --omit=dev`: 0 known vulnerabilities. |

## Not covered

- Vercel Firewall, environment variables, function logs and usage, and Google Cloud quota, budget and key-restriction settings. These are needed to close SEC-01.
- Active penetration testing or load testing of the deployment. Only the six zero-cost requests listed above were sent.
- Git history before `a601f65`, which was covered by the 2026-10-29 audit.
- Google's data retention for translated text.

## Status of the 2026-10-29 findings

| Previous item | Now |
| --- | --- |
| Public cost/abuse controls unverified | **Escalated to SEC-01**: the gateway is now enabled in production. |
| Six dev-dependency advisories | **Worse**: 15 packages (SEC-04). |
| No upstream timeout or response bound | Still open (SEC-06). |
| Git identity and Classroom50 linkage (P-01, P-02) | Unchanged; accepted by the owner. |
