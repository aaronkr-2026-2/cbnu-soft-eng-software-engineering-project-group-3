# Security Audit — 2026-11-19

*Could someone steal the API key, break the page, or run up the owner's Google bill? The key is safe. The bill is not protected.*

Commit `2e8e68b` · live site: `https://srt-translator-tawny.vercel.app` (served the same build) · benchmarks: [OWASP Top 10:2025](https://top10.owasp.org/2025/0x00_2025-Introduction), [OWASP API Security Top 10:2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/), [OWASP ASVS 5.0.0](https://owasp.org/www-project-application-security-verification-standard/) (Level 1 requirements that apply to an app without accounts)

This audit follows up the [2026-10-29 security and privacy audit](SECURITY_AUDIT_2026-10-29.md). That report remains the record for Git history, personal data and the identity disclosures the owner accepted. This one looks at the app, the gateway, the deployment and the dependencies as they are today.

## The short version

**The API key is well protected. The spending is not.**

The basic protections hold. The Google API key never leaves the server and is not in the browser bundle. Error messages reveal nothing internal. Subtitle text cannot inject code into the page. We found **no XSS, no injection and no leaked secrets**.

The weak point is cost. **The translation gateway is switched on in production, anyone can use it without logging in, and we could not verify any limit on how much they use it.** A single request can cost the owner about $2. The safeguards the project's own rules require before switching it on (a Vercel rate limit and Google quota caps) may exist in the dashboards, but nothing in the repository records them.

Smaller issues: other websites can make their visitors' browsers send translation requests, the site sends almost no browser security headers, and the development tools have 15 known vulnerabilities. The code that actually ships to users has none.

## At a glance

| | ID | What's wrong | Who acts |
| --- | --- | --- | --- |
| 🔴 | SEC-01 | Anyone can spend the owner's Google budget | Owner (dashboards), then code |
| 🟠 | SEC-02 | Other websites can send requests through their visitors' browsers | Code (two header checks) |
| 🟠 | SEC-03 | Almost no browser security headers | `vercel.json` |
| 🟠 | SEC-04 | 15 vulnerable development packages (production: 0) | One update commit |
| 🟡 | SEC-05 | GitHub's secret scanning and Dependabot fixes are off on the course repo | Repo settings |
| 🟡 | SEC-06 | Google calls have no timeout; the language list is never cached | Gateway code |
| 🟡 | SEC-07 | The code that guards the key isn't type-checked | Tooling |
| ⚪ | SEC-08 | No alert would warn of abuse | Monitoring |
| ⚪ | SEC-09 | Prompt injection through subtitles has limited impact | None needed |

🔴 **High**: exploitable now, with real cost. 🟠 **Medium**: a real weakness that needs a specific condition, or a missing defensive layer. 🟡 **Low**: hardening. ⚪ **Info**: worth knowing.

---

## 🔴 SEC-01 — Anyone can spend the owner's Google budget

**Main point: the public translation endpoint is on, needs no login, and has no limit that we could verify.**

The translation gateway charges every request to the owner's Google account, and it is open to anyone. Whether anything stops a script from calling it thousands of times depends on settings in the Vercel and Google dashboards, which this audit could not see.

**How we know it's on.** We sent an empty request, which costs nothing because Google never receives it. The gateway replied **400 "invalid request"**. A switched-off gateway checks the on/off flag *before* reading the request and replies **503 "gateway disabled"** (`translationGateway.mjs:177-186`). So production has `TRANSLATION_GATEWAY_ENABLED=true`.

**What's missing.** The gateway has no login, no per-person limit and no daily allowance (`translationGateway.mjs`, `vercelAdapter.mjs`). The browser paces its own requests, but a script ignores the browser. AGENTS.md says the switch should only be turned on *after* an owner allowance, a Vercel Firewall rate limit and Google quota/budget caps are in place. `PROJECT_STATE.md` still lists all three as outstanding. They may exist in the dashboards, so this report calls them **unverified**, not absent.

**What it could cost.** One request can carry up to 100,000 bytes, which at the $20-per-million-characters list price is about **$2**. A hundred scripted requests would cost about **$200**. Only a hard Google quota cap stops spending. A budget *alert* only sends an email.

**Fix (owner first):**

1. In Vercel, confirm a Firewall rate-limit rule covers `/api/translation` and `/api/translation/languages`.
2. In Google Cloud, set hard quota caps (characters per minute and per day) for the Translation API, and add budget alerts.
3. Restrict the API key to the Cloud Translation API only (an *API* restriction, not a website restriction).
4. Record the evidence in `PROJECT_STATE.md`, as AGENTS.md requires.
5. If any of the above can't be confirmed, set `TRANSLATION_GATEWAY_ENABLED=false` until it can.
6. In code, consider a server-side daily allowance (a small counter in Vercel KV/Upstash) and Vercel's bot protection on the POST route.

*OWASP: API4:2023 Unrestricted Resource Consumption, API6:2023 Unrestricted Access to Sensitive Business Flows, A06:2025 Insecure Design.*

## 🟠 SEC-02 — Other websites can send requests through their visitors' browsers

**Main point: a malicious web page can make each visitor's browser call the translation endpoint, spreading the abuse across many IP addresses.**

Before a browser sends a JSON request to another website, it normally asks that site for permission first (a CORS "preflight"). A request labelled `text/plain` skips that step, and our gateway reads the body as JSON anyway. We tested this from a fake origin (`https://evil.example`) with an empty body: the gateway parsed and validated it. With a real body, the request would go to Google.

**Why it matters:** the main defence in SEC-01 is a per-IP rate limit. A limit like that can't tell a thousand unknowing visitors apart from an attack, so this hole weakens the very control that SEC-01 depends on.

**Fix:** in `vercelAdapter.mjs` (and the local `index.mjs`):

- Reject POSTs whose `Content-Type` isn't `application/json`, with a 415. The app already sends that header, and a cross-site JSON request needs a preflight, which already fails with 405.
- Reject requests whose `Sec-Fetch-Site` header is present and isn't `same-origin`, with a 403.

Add a test for each.

*OWASP: A01:2025 Broken Access Control (cross-site request forgery belongs here).*

## 🟠 SEC-03 — The site sends almost no security headers

**Main point: HTTPS enforcement is on, but the browser protections that would contain a future bug are missing.**

Security headers act as a second line of defence. Today's code doesn't strictly need them, because React escapes text and there is no login for an attacker to target. A Content-Security-Policy, though, would stop an injected script from running if a future bug or a compromised package ever introduced one. Lighthouse reports the same gap ("No CSP found in enforcement mode", "No COOP header").

| Header | Present? |
| --- | --- |
| `Strict-Transport-Security` (HTTPS only, preload) | ✅ Vercel default |
| `Content-Security-Policy` | ❌ |
| `X-Content-Type-Options: nosniff` | ❌ |
| `X-Frame-Options` / CSP `frame-ancestors` | ❌ |
| `Referrer-Policy` | ❌ |
| `Permissions-Policy` | ❌ |

**Fix:** add a `headers` block to `vercel.json`. Start the CSP in **report-only** mode, so it logs problems without breaking anything. Ant Design injects `<style>` tags, so `style-src` needs `'unsafe-inline'` (or a nonce). The built `index.html` has no inline scripts.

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

Before switching the CSP to enforcing, check the browser console in both themes, on the guide, and during a mocked translation. Revisit `geolocation=()` if the open telemetry decision ever chooses browser location.

*OWASP: A02:2025 Security Misconfiguration.*

## 🟠 SEC-04 — Development tools have 15 known vulnerabilities, up from 6

**Main point: everything shipped to users is clean, but the tools on the developer's machine (Vite, Vitest, ESLint) need updating.**

`npm audit` finds **0** issues in production dependencies and **15** in development packages (4 high, 11 moderate, 0 critical). The previous audit found 6 and left them open. These packages don't ship to users, but the Vite advisories matter on the developer's computer whenever `npm run dev` is running, even though the dev server only listens on `localhost`. Every fix is a non-major update.

| Package (locked) | Severity | Fixed by |
| --- | --- | --- |
| `vite` 8.3.0 | High: dev-server file exposure, cross-origin script execution via custom middleware, `launch-editor` command issues ([GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22), [GHSA-9jrq-w75r-8gcw](https://github.com/advisories/GHSA-9jrq-w75r-8gcw)) | `vite` ≥ 8.3.8 |
| `undici` (transitive) | High: eight advisories, including a [TLS validation bypass](https://github.com/advisories/GHSA-2m5v-pch6-74hx) | ≥ 8.12.2 |
| `source-map-js` (transitive) | High: [event-loop DoS](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) | ≥ 1.2.2 |
| `zod` (transitive) | High: [memory exhaustion](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) | ≥ 4.6.6 |
| `vitest` / `@vitest/mocker` 5.0.1 | Moderate: [code injection via mock registration](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) | `vitest` ≥ 5.1.1 |
| `typescript-eslint` 8.70.0 (+5 sub-packages), `eslint` 10.10.0, `@eslint/config-array`, `minimatch` | Moderate: [minimatch ReDoS](https://github.com/advisories/GHSA-g3hv-75wg-m249) | `typescript-eslint` 8.73.0, `eslint` 10.15.0 |

**Fix:** one focused commit. Bump `vite`, `vitest`, `eslint` and `typescript-eslint` to the versions above, run `npm update` for the transitive packages, then re-run `npm run check`, `npm run test:e2e` and `npm audit`.

*OWASP: A03:2025 Software Supply Chain Failures.*

## 🟡 SEC-05 — GitHub's security features are off on the course repo

**Main point: secret scanning, push protection and automatic dependency fixes are disabled on the repository that holds the code.** Secret scanning and push protection are already on in the deploying fork.

If someone accidentally commits an API key, push protection blocks the push and secret scanning raises an alert. On the course repo, neither feature is active.

| Setting | Course repo (public) | Deploying fork (public) |
| --- | --- | --- |
| Secret scanning | ❌ disabled | ✅ enabled |
| Push protection | ❌ disabled | ✅ enabled |
| Dependabot alerts | ✅ enabled | — |
| Dependabot security updates | ❌ disabled | ❌ disabled |
| `dependabot.yml` / CodeQL workflow | none | none |

**Fix:** turn these on where you have admin rights; the course organization may have to do it on its repo. Add a `.github/dependabot.yml` covering `npm` and `github-actions`. The CI actions are already pinned to commit SHAs, and Dependabot can keep those pins up to date.

*OWASP: A03:2025.*

## 🟡 SEC-06 — Google calls have no timeout, and the language list is never cached

**Main point: the gateway waits on Google with no timeout or size limit, and downloads the language list again on every page visit.**

`google()` (`translationGateway.mjs:121-128`) calls `fetch` without a timeout and reads the whole response with no size limit. The previous audit flagged this too. Separately, every page load triggers `/api/translation/languages`, which calls Google and responds `Cache-Control: no-store` (the live response showed `x-vercel-cache: MISS`). A list that rarely changes is fetched again for every visitor, and anyone who reloads the page triggers another call to Google.

**Fix:**

- Pass `signal: AbortSignal.timeout(25_000)`, which stays under the 30-second function limit, and turn timeouts into a clean 504.
- Serve the language list with `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800`.

*OWASP: A10:2025 Mishandling of Exceptional Conditions; API4:2023.*

## 🟡 SEC-07 — The code that guards the key isn't type-checked

**Main point: the gateway is plain JavaScript that TypeScript never checks.**

`tsconfig.json` checks only the frontend. The gateway (`backend/server/*.mjs`, `api/**/*.mjs`) holds the API key and enforces the request limits, yet it has no type checking. A strict check reports 37 errors, mostly implicit `any`, plus one possibly-undefined `request.url` in `index.mjs:41`. Unit tests cover 83% of `translationGateway.mjs` and none of the local server `index.mjs`.

**Fix:** see CQ-04 in the [code quality audit](CODE_QUALITY_AUDIT_2026-11-19.md).

## ⚪ SEC-08 — No alert would warn of abuse

**Main point: as things stand, abuse would most likely be discovered from the bill.**

The gateway logs only upstream failures (status and category), which is good for privacy: no subtitle text and no key is logged. But nothing counts requests or alerts on a spike. Use Google budget alerts together with Vercel usage notifications or Observability so SEC-01 abuse is noticed early. Don't start logging subtitle text or client IPs; telemetry retention is still an open decision.

*OWASP: A09:2025 Security Logging & Alerting Failures.*

## ⚪ SEC-09 — Prompt injection through subtitles has limited impact

**Main point: a booby-trapped subtitle can only change its own translation.**

Subtitle text goes to Google's Translation LLM, so in principle a crafted line could steer the model. The output is checked before it is used: the item count and IDs must match, only balanced `<i>`, `<b>` and `<u>` tags are allowed, brackets and music symbols must be unchanged, and the text can't be empty. It is rendered as plain text and ends up only in the visitor's own file. No change is needed.

*OWASP: [LLM01 Prompt Injection](https://genai.owasp.org/llm-top-10/).*

---

## What's already solid

| Protection | How we checked |
| --- | --- |
| **The key never reaches the browser** | The server reads it from its environment and sends it as the `x-goog-api-key` header (`translationGateway.mjs:115-127`). The built JavaScript has 0 matches for `AIza`, `x-goog-api-key` or `GOOGLE_CLOUD`. Vite's `envDir: false` and `server.fs.deny` keep `.env` files away from the dev server. |
| **No secrets in new commits** | 0 credential-pattern matches in lines added since the last audit (`a601f65..HEAD`) and in tracked files. Only `.env.example` is tracked. |
| **Errors reveal nothing** | The browser receives only "Translation gateway request failed." plus a category from a fixed list. Logs contain only the status and category. |
| **Inputs are checked** | Model allowlist; `target` must match `^[a-zA-Z-]{2,20}$`; 1–128 non-empty strings; TLLM ≤ 30,000 characters; a 100,000-byte body limit enforced while streaming (413); a method allowlist (405). |
| **No way to inject a script** | No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, browser storage or `postMessage` in production code. Subtitle markup allows only `<i>`, `<b>` and `<u>` with no attributes. |
| **Careful browser requests** | `credentials: 'omit'`, `cache: 'no-store'`, `redirect: 'error'`, a 15-second timeout and cancellation. |
| **Safe downloads** | Filenames drop control characters and `\ / : * ? " < > \|`. The language suffix allows only letters, digits and `-`. |
| **Safe external links** | Every new-tab link has `rel="noopener noreferrer"`. |
| **Nothing extra is served** | `/.env`, `/.git/config`, the archived MVP and `*.js.map` all return 404. `check:build` blocks source maps, key markers and legacy endpoints. |
| **Transport** | HTTPS-only with HSTS preload. API responses are never cached. |
| **CI** | Actions are pinned to commit SHAs with read-only permissions. Only `fsevents` (an optional macOS dependency) runs an install script. |
| **Production dependencies** | `npm audit --omit=dev`: 0 known vulnerabilities. |

## What this audit didn't check

- Vercel Firewall, environment variables, logs and usage, and Google Cloud quota, budget and key restrictions. These are needed to close SEC-01.
- Penetration or load testing. Only the six zero-cost requests listed below were sent.
- Git history before `a601f65`, which the 2026-10-29 audit covered.
- How long Google keeps translated text.

## Since the last audit (2026-10-29)

| Then | Now |
| --- | --- |
| Public cost/abuse controls unverified | ⬆️ **Escalated to SEC-01**: the gateway is now enabled in production |
| 6 dev-dependency advisories | ⬆️ **Worse**: 15 packages (SEC-04) |
| No upstream timeout or response bound | ➡️ Still open (SEC-06) |
| Git identity and Classroom50 linkage (P-01, P-02) | ➡️ Unchanged; accepted by the owner |

## What to do next

1. **SEC-01, today:** confirm the Vercel rate limit and Google quota caps, or switch the gateway off.
2. **SEC-02:** two header checks in the adapter, with tests.
3. **SEC-04:** one dependency-update commit.
4. **SEC-03:** security headers, with the CSP in report-only mode first.
5. **SEC-05 and SEC-06:** repository settings, a timeout and caching.

## How this audit was done

| Area | Approach |
| --- | --- |
| Code review | Read all production code: `backend/server/*.mjs`, `api/**/*.mjs`, `frontend/src/**`, `vite.config.ts`, `vercel.json` and the CI workflow. Searched for dangerous sinks (`dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, browser storage, `postMessage`, `import.meta.env`). |
| Live deployment | Six read-only or zero-cost requests: `GET /`, `GET /api/translation/languages`, an empty `POST /api/translation` (`{}` is rejected before Google), a cross-origin `text/plain` POST with `{}`, a CORS preflight, and `GET` on the POST route. Also probed paths that should not be served and read the response headers. **No translation was sent to Google.** |
| Lighthouse 13.6.0 | Best-practices category, including the CSP, origin-isolation and Trusted Types checks. |
| Dependencies | `npm audit --package-lock-only`, with and without `--omit=dev`; counted packages with install scripts. |
| Secrets | Searched `dist/`, lines added since `a601f65` (5 commits) and all tracked files for Google, GitHub, AWS, Slack and OpenAI key patterns and private-key blocks. |
| Repository settings | Read `security_and_analysis` through the GitHub API for the course repo and the fork. |
