# Auth integration / same-origin development transport verification

## Status and boundaries

OAuth merge and backend/dev transport work verified in
`/home/kha/gym-integration`, branch `integration-auth-ui`, Node v22.22.1,
npm 10.9.9. **T2 is not fully complete: the translated network-error rendering
must be handed to the frontend agent.** No components, pages, styles or
translations were edited by the backend agent.

No changes were made under `/srv/gym` or `/home/kha/gym-oauth`; no running
Docker service was stopped, restarted or rebuilt. No shared application DB
migration, seed, registration or other data write was performed. Existing
API/browser fixtures created and dropped their own uniquely named databases.
The only live login submissions used a nonexistent account. Local env copies
are ignored and uncommitted; only the worktree web env's API base was updated.
All worktree development servers have stopped (ports 3100/3101/3104/4103 had
no listeners at final inspection).

## T1

Normal merge commit: `843eba5 Merge OAuth backend to support the redesigned auth UI`.
No conflicts; no manual resolutions or dropped changes.

Contract inspection found no mismatch:

- `GET /api/v1/auth/oauth/providers`: no parameters/body/authentication.
  Actual disabled configuration: `200 {"success":true,"data":{"google":false,"facebook":false}}`.
  The web API client unwraps `data`, so OAuthButtons receives the expected
  `{google: boolean, facebook: boolean}` and disables unavailable providers.
- `GET /api/v1/auth/oauth/:provider/start`: `provider` is `google` or `facebook`;
  no body or session required; full-page navigation, not fetch. Enabled flow
  sets the HttpOnly OAuth state cookie and returns 302 to the provider.
- `GET /api/v1/auth/oauth/:provider/callback`: provider query `state` plus
  `code` or `error`, and matching state cookie; no existing login required.
  Success sets `auth_token`, clears state cookie and redirects 302 to
  `${WEB_URL}/auth/callback`. The frontend then uses authenticated `GET /auth/me`.
- Failure is a 302 redirect with `?error=CODE`, not a JSON error:
  `OAUTH_DENIED` (consent denied), `OAUTH_FAILED` (invalid state/provider data,
  exchange or persistence failure), `OAUTH_EMAIL_MISSING`,
  `OAUTH_EMAIL_UNVERIFIED`, `OAUTH_NOT_CONFIGURED`, `ACCOUNT_DEACTIVATED`.
  All codes have matching frontend handling. No browser-supplied redirect is trusted.
- Without valid WEB_URL, redirect is a fixed relative callback path. Set WEB_URL
  even with providers disabled.

Migration 0008 is merged but **not applied to shared development data**. Deploying
the merged user projection before that migration breaks DB-backed auth reads.

### T1 commands and actual result tails

All run from the integration worktree; each exited 0.

| Command | Tail / result |
| --- | --- |
| `npm ci` | `added 477 packages, and audited 481 packages`; 19 vulnerabilities (15 moderate, 4 high), no audit fix attempted |
| `npm run build --workspace @multi-gym/shared` | `tsc` |
| `npm run typecheck` | all three workspace `tsc --noEmit` commands completed |
| `npm run typecheck:tests --workspace @multi-gym/api` | `tsc -p tsconfig.tests.json` |
| `npm run lint` | `eslint . --max-warnings=0`, no diagnostics |
| `npm run test:oauth --workspace @multi-gym/api` | 3/3 unit tests; migration preserves legacy rows/passwords/gates; `PASS: 17 OAuth full-app HTTP/DB groups (mocked providers, disposable database).` |
| `npm run test:security --workspace @multi-gym/api` | 12/12 unit tests; `PASS: 13 QA-01 full-app HTTP/DB groups, 66 private routes.` |
| `npm run build` | web `✓ built in 11.60s`, API/shared `tsc` |

## T2: reproduce first

Chromium was already installed and launched successfully through Playwright.
Tests used a browser running **on the server**, not on the reporter's remote
computer. The live site still served the old UI/API throughout this work.

| Live browser origin | Captured request / console / visible outcome |
| --- | --- |
| `http://localhost:3000` | `POST http://localhost:4000/api/v1/auth/login` returned HTTP 401; alert `Email hoặc mật khẩu không chính xác.` No login network failure reproduced. `/auth/me` 401 and `/auth/oauth/providers` 404 were ordinary HTTP responses. |
| `http://192.168.1.27:3000` | Login still targeted `http://localhost:4000/api/v1/auth/login`. Console: `Response to preflight request doesn't pass access control check: No 'Access-Control-Allow-Origin' header is present on the requested resource.` Request failed `net::ERR_FAILED`; alert `Failed to fetch`. Discovery/session reads also failed browser CORS. |
| `http://100.112.244.40:3000` | Same wrong localhost API target and preflight CORS rejection, `net::ERR_FAILED`, alert `Failed to fetch`. |

Separate unavailable-API simulation: worktree Vite on `127.0.0.1:3101`, browser
API base `http://127.0.0.1:4199` (checked closed). Login/discovery/session
requests failed `net::ERR_CONNECTION_REFUSED`; alert `Failed to fetch`.
The server was stopped afterwards.

**Confirmed:** absolute browser localhost API targeting; missing allowed-origin
CORS response on LAN/Tailscale; missing Vite proxy; raw network message shown
by forms; closed browser API port reproduces the failure.

**Not confirmed on the reporter's machine:** only web port forwarded, firewall,
remote loopback mapping, or another cause of the reported localhost failure.
These cannot be inferred from server-local Chromium. The proxy addresses the
single-forwarded-port case without assuming that was the actual environment.
No live registration was submitted. Register shares the same client transport;
actual registration was exercised only in disposable databases.

Secure cookies on HTTP IP origins were a deployment risk, not a successful live
login observation (no live credentials used). Tests below confirm working
HttpOnly session persistence on both HTTP IP origins with dev Secure=false.

## Changes / security reasoning

- Browser API default is `/api/v1`; Vite proxies `/api` using server-side
  `API_PROXY_TARGET`, default `http://localhost:4000`.
- Compose sets browser base `/api/v1` explicitly, overriding the old bind-mounted
  web `.env`, and proxy target `http://api:4000`.
- Both tracked Vite config sources (`.ts` and emitted `.js`/`.d.ts`) are kept in
  sync because Vite can select the checked-in JS before TS.
- **No changes to requireTrustedOrigin.** The existing exact `CORS_ORIGIN`
  allow-list remains authoritative; Compose now passes it through. Proxy does
  not rewrite Origin and does not grant trust from Host/X-Forwarded-*.
  Tests prove configured origins/Referer accepted, foreign/null/wrong-port
  origins rejected 403, and forwarding-header spoofing cannot bypass the gate.
  Unknown Host is also rejected by Vite before Express.
- HTTP-development Compose/examples use COOKIE_SECURE=false. API's default
  secure behavior and unconditional production Secure=true are unchanged.
  Added child-process config tests cover development and production with both
  true/false overrides. HttpOnly, SameSite=Lax, Path=/api/v1 are preserved.
- OAuth API_PUBLIC_URL and WEB_URL now document the same canonical browser web
  origin, e.g. localhost:3000, not internal `api:4000` or unforwarded port 4000.
  The host-only state cookie's callback path remains unchanged. Password auth
  can support several explicit origins; an OAuth flow must start on its one
  configured canonical origin. Real providers may require HTTPS.
- No API schema, endpoint payload, authorization policy, or migration was
  changed by T2. New tests and configuration only; existing tests not weakened.

### Tests first / red to green

Before implementation, the new proxy suite exited **1: 4 failed**:
three browser-origin cases got HTML instead of JSON from
`/api/v1/auth/oauth/providers` (`Unexpected token '<'`); proxied logout was 404
instead of 200. Browser API-port requests were blocked in the tests, so the
old client could not accidentally register against the live API.

First post-fix run: three origin cases passed; one security case failed because
Vite rejected a hostile Host before Express and returned text, not JSON. The
test was corrected to assert that outer boundary separately; direct API Host
spoofing and proxy forwarded-header rejection remain covered. Test typecheck
also initially caught a union of optional header keys; an explicit
`Record<string,string>[]` fixed the test typing.

Final proxy suite: **exit 0, 5 passed (60.0s)**. Each browser origin on port 3100
reported:

```text
providers 200; login 401; register 201; login/me 200 after reload;
HttpOnly HTTP cookie persisted
```

Origins: localhost, 192.168.1.27, 100.112.244.40. API fixture port 4103 was
loopback-only; browsers were forced to fail any cross-origin `/api/v1` request.
All writes used the existing unique disposable browser DB fixture.
The remaining cases checked origin rejection and disabled OAuth 302 redirects
back through the configured web origin.

### Final verification commands

| Command | Exit / actual result |
| --- | --- |
| `npm run typecheck` | 0; three workspace typechecks |
| `npm run typecheck:tests --workspace @multi-gym/api` | 0 |
| `npm run typecheck:e2e --workspace @multi-gym/web` | 0 |
| `npm run lint` | 0; no diagnostics |
| `npm run build` | 0; final build with relative worktree env: `✓ built in 11.39s`, API/shared `tsc` |
| `npm run test:security --workspace @multi-gym/api` | 0; 13/13 unit tests; 13 full-app groups, 66 private routes |
| `npm run test:oauth --workspace @multi-gym/api` | 0; 3/3 unit tests, disposable migration check, 17 full-app groups |
| `npm run test:auth --workspace @multi-gym/web` | 0; `8 passed (1.1m)` |
| `npm run test:auth-proxy --workspace @multi-gym/web` | 0; `5 passed (60.0s)` |
| `docker compose config --quiet` | 0; quiet mode avoids printing interpolated secrets |
| `git diff --check` | 0 |

Logs are ignored worktree files `.t1-*.log` and `.t2-*.log`; command output was
also returned to the Planner. No real-provider OAuth, production deployment,
remote reporter browser, or Node 20 run is claimed.

## Frontend handoff / remaining risks

**Required before declaring all of T2 complete:** in
`/home/kha/gym-integration/apps/web/src/pages/LoginPage.tsx` and
`/home/kha/gym-integration/apps/web/src/pages/RegisterPage.tsx`, handle
`err instanceof ApiClientError && err.code === 'NETWORK_ERROR'` using the
current language's `t.errors.network`, before generic API-error rendering.
The current outer non-ApiClientError fallback never catches this wrapped
network error. No translation additions or broader i18n changes are needed.
Frontend should test aborted login and register requests in both languages;
backend did not edit presentation or claim this check passes.

Other risks:

- Proxy clients share the existing per-process/IP login rate limit. Do not
  blindly enable trust proxy to avoid it; design trusted proxy IPs separately.
- This machine-specific proxy suite requires the listed LAN/Tailscale interfaces.
- Vite proxy is not included in static build output; production needs its own
  same-origin HTTPS reverse proxy.
- Existing report/gallery image helpers still have absolute localhost fallbacks
  when VITE_API_BASE_URL is absent. The documented `/api/v1` env and Compose
  override make them relative; consolidating those helpers is outside auth.
- npm audit reported 19 dependency findings; no dependency changes attempted.

## Deployment handoff (NOT EXECUTED)

Coordinate with the teammate using `/srv/gym` and obtain approval for downtime,
backup/migration and restart. **Do not check out merged API sources while the
old schema is serving requests:** API sources are bind-mounted live.

1. With approval, from `/srv/gym`, stop **api/web only**, leaving PostgreSQL up:
   `docker compose stop api web`.
2. Integrate the reviewed local branch using a normal merge:
   `git merge integration-auth-ui` (first ensure teammate work is committed/safe).
3. Preserve existing secrets; set root `.env`:
   `NODE_ENV=development`, `COOKIE_SECURE=false`,
   `CORS_ORIGIN=http://localhost:3000,http://127.0.0.1:3000,http://192.168.1.27:3000,http://100.112.244.40:3000`,
   `API_PUBLIC_URL=http://localhost:3000`, `WEB_URL=http://localhost:3000`.
   Keep provider credentials blank until separately approved/configured.
   Set `apps/web/.env` to `VITE_API_BASE_URL=/api/v1` and
   `API_PROXY_TARGET=http://localhost:4000` for host runs (Compose overrides
   target to `http://api:4000`). Mirror API values in `apps/api/.env` for host
   runs, without copying Docker-internal DB URLs into host configuration.
4. `docker compose config --quiet` and `docker compose build api web`.
5. **Separate approved DBA stage:** take/verify backup, review locking, then
   apply migration 0008 before API start. The later migration stage can use
   `docker compose run --rm --no-deps api npm run db:migrate --workspace @multi-gym/api`
   only after its backup/approval gates. This task did not execute it.
6. `docker compose up -d --no-deps api web`. Rebuild/recreation is needed:
   new API migration/package files are image contents; changed environment is
   not picked up by a plain restart of an old container.
7. Smoke-check all origins, disabled discovery and session persistence.
   Finish/review the frontend network-error handoff before release acceptance.

Choose the canonical OAuth origin before enabling real credentials; if not
localhost, update BOTH URLs and provider-console callback URLs. Production
must use HTTPS, NODE_ENV=production and an explicit production allow-list.

## Absolute changed-file inventory

T1 merge, relative to its first parent (including upstream tests as merged):

```text
/home/kha/gym-integration/.env.example
/home/kha/gym-integration/apps/api/.env.example
/home/kha/gym-integration/apps/api/drizzle/0008_bouncy_jamie_braddock.sql
/home/kha/gym-integration/apps/api/drizzle/meta/0008_snapshot.json
/home/kha/gym-integration/apps/api/drizzle/meta/_journal.json
/home/kha/gym-integration/apps/api/package.json
/home/kha/gym-integration/apps/api/src/config/index.ts
/home/kha/gym-integration/apps/api/src/config/oauth.ts
/home/kha/gym-integration/apps/api/src/controllers/auth.controller.ts
/home/kha/gym-integration/apps/api/src/controllers/oauth.controller.ts
/home/kha/gym-integration/apps/api/src/database/schema/users.ts
/home/kha/gym-integration/apps/api/src/routes/auth.routes.ts
/home/kha/gym-integration/apps/api/src/services/auth.service.ts
/home/kha/gym-integration/apps/api/src/services/oauth-provider.service.ts
/home/kha/gym-integration/apps/api/src/utils/auth-cookie.ts
/home/kha/gym-integration/apps/api/src/utils/oauth-state.ts
/home/kha/gym-integration/apps/api/tests/admin-user.integration.test.ts
/home/kha/gym-integration/apps/api/tests/gym-onboarding.cases.ts
/home/kha/gym-integration/apps/api/tests/oauth-state.test.ts
/home/kha/gym-integration/apps/api/tests/oauth.integration.test.ts
/home/kha/gym-integration/apps/api/tests/oauth.migration.test.ts
/home/kha/gym-integration/apps/api/tests/staffing.integration.test.ts
/home/kha/gym-integration/docker-compose.yml
/home/kha/gym-integration/docs/API_SPEC.md
/home/kha/gym-integration/docs/ARCHITECTURE_DECISIONS.md
/home/kha/gym-integration/docs/AUTHENTICATION_DESIGN.md
/home/kha/gym-integration/docs/DATABASE_SPEC.md
/home/kha/gym-integration/docs/OAUTH_AUTHENTICATION.md
```

T2:

```text
/home/kha/gym-integration/.env.example
/home/kha/gym-integration/README.md
/home/kha/gym-integration/apps/api/.env.example
/home/kha/gym-integration/apps/api/package.json
/home/kha/gym-integration/apps/api/tests/cookie-config.test.ts
/home/kha/gym-integration/apps/web/.env.example
/home/kha/gym-integration/apps/web/package.json
/home/kha/gym-integration/apps/web/src/services/api-client.ts
/home/kha/gym-integration/apps/web/vite.config.ts
/home/kha/gym-integration/apps/web/vite.config.js
/home/kha/gym-integration/apps/web/vite.config.d.ts
/home/kha/gym-integration/apps/web/playwright.auth-proxy.config.ts
/home/kha/gym-integration/apps/web/e2e/auth-proxy.spec.ts
/home/kha/gym-integration/docker-compose.yml
/home/kha/gym-integration/docs/OAUTH_AUTHENTICATION.md
/home/kha/gym-integration/docs/AUTH_PROXY_VERIFICATION.md
```

Ignored local-only env copies: `/home/kha/gym-integration/.env`,
`/home/kha/gym-integration/apps/api/.env`,
`/home/kha/gym-integration/apps/web/.env`. No env values are committed.
