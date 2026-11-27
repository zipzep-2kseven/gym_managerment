# Google / Facebook social authentication

## Scope and deployment safety

Server authorization-code flow; no provider tokens are persisted or logged, no new dependency or business table. Migration `0008_bouncy_jamie_braddock.sql` is generated, **not applied to the shared development database**. Apply the reviewed migration before deploying this API version: Drizzle user projections now reference the two new columns.

## Frontend API contract

All paths below start with `/api/v1/auth`. No existing login/session cookie is required.

| Method/path | Input | Success |
| --- | --- | --- |
| `GET /oauth/providers` | No body/query | `200 {"success":true,"data":{"google":true,"facebook":true}}` |
| `GET /oauth/:provider/start` | `provider=google` or `facebook`; no body | 302 to provider consent; sets short-lived OAuth cookie |
| `GET /oauth/:provider/callback` | Provider query `state` and `code`, or `state` and `error`; no body | Sets normal `auth_token`, clears OAuth cookie, 302 to `${WEB_URL}/auth/callback` |

Use **full-page navigation**, not a fetch requiring CORS, for start. No `return_to`/redirect URL from the browser is accepted. Google scope is `openid email profile`; Facebook is `public_profile,email`, requesting only `id,name,email`.

Callback example: `GET /api/v1/auth/oauth/google/callback?state=<nonce>&code=<provider-code>` with the matching `oauth_google` cookie. On success, frontend calls existing `GET /api/v1/auth/me` with credentials; roles/profile/status/password gate come from DB, not redirect parameters. Test fixture names include `Nguyễn Minh An` (Google Customer) and `Lê Minh` (Facebook Customer). No token is returned in URL or JSON.

Errors redirect 302 to `${WEB_URL}/auth/callback?error=<CODE>`; they are not JSON error bodies:

| Code | Meaning |
| --- | --- |
| `OAUTH_DENIED` | Valid state and provider `error=access_denied` |
| `OAUTH_FAILED` | Invalid/missing/expired state or cookie, unknown provider, malformed query/profile, token/profile HTTP failure, conflicting provider binding or persistence failure |
| `OAUTH_EMAIL_MISSING` | Unbound identity has no email; cannot create/link |
| `OAUTH_EMAIL_UNVERIFIED` | Unbound Google email is not explicitly verified; or Facebook email belongs to an existing account |
| `OAUTH_NOT_CONFIGURED` | Missing provider ID/secret or invalid/missing API/web origins |
| `ACCOUNT_DEACTIVATED` | Resolved account is INACTIVE/SUSPENDED |

For an already-bound identity, email may be missing/changed: lookup by subject wins, without changing the account's email/profile/roles. A failed OAuth attempt does not erase a pre-existing auth session; it never issues a new one.

If `WEB_URL` itself is missing/invalid, there is no trusted web destination: providers are disabled and redirects fail closed to the fixed **relative** `/auth/callback?error=OAUTH_NOT_CONFIGURED` on the API origin. Configure WEB_URL even if provider credentials are absent.

Password endpoints keep their inputs and success responses. OAuth-only password login returns existing 401 `INVALID_CREDENTIALS`. Authenticated `POST /change-password`, e.g. `{"current_password":"Password@123","new_password":"Changed@123"}`, returns 400 for a NULL hash:

```json
{"success":false,"error":{"code":"INVALID_CURRENT_PASSWORD","message":"Mật khẩu hiện tại không chính xác.","details":null}}
```

This is not a first-password setup or account-linking endpoint. For accounts with a password, legacy wrong-current-password code remains `INVALID_CREDENTIALS`.

## Account policy

- `google_subject` and `facebook_subject` are unique nullable columns. Email is never used as provider subject. Facebook IDs are app-scoped; replacing the Meta app is not a transparent credential rotation.
- Search provider subject first. Existing users must be ACTIVE. No rewriting existing subject, password, profile, roles or `must_change_password`.
- Google first create/link requires boolean `email_verified === true`. Verified email can link an existing account; set `email_verified_at` if absent. Email normalization matches password registration.
- Facebook Graph `email` does **not** assert email ownership. `verified`/`is_verified` describe account/profile verification, not email verification; neither is used. Existing-email first login returns `OAUTH_EMAIL_UNVERIFIED`; new email creates Customer with `email_verified_at=NULL`.
- New account is exactly Customer, profile name from provider (trimmed, 2–100 characters), no phone/password. User/profile/role creation is atomic. Unique constraints, row locks and bounded retries handle concurrent creation/linking without overwriting a binding.
- Existing roles are retained, including staff/admin roles: this flow grants no new role to an existing account. Password gate remains effective through existing DB-backed authorization.
- Password hash NULL causes dummy verification plus 401 on password login; changing password cannot establish an initial password.
- Automatic Google email linking is the approved policy, not an interactive proof of an existing account password. Existing password credentials/sessions are preserved. A future authenticated linking/recovery design could address account pre-registration or compromised-credential scenarios; this task does not silently change that policy.

## State, cookies and provider HTTP

- Each flow generates independent random 256-bit nonce and PKCE verifier. Cookie payload contains provider, nonce, verifier, issue/expiry milliseconds.
- HMAC-SHA256 signs the payload using a key derived by HMAC from `JWT_SECRET` with label `multi-gym/oauth-state/v1`. It is signed, **not encrypted**. No JWT token is accepted as a state cookie.
- `oauth_google` / `oauth_facebook`: HttpOnly, SameSite=Lax, Secure follows existing auth config, TTL 600 seconds, host-only, path `/api/v1/auth/oauth/<provider>/callback`. No server-side state.
- Verify MAC, shape, provider, TTL and nonce; fixed-length MAC/nonce comparisons use `timingSafeEqual`. Clear cookie at callback entry for success, denial and all failures; deletion reaches the browser with the response.
- Survives restart/multiple instances if all instances share JWT_SECRET and synchronized clocks. Secret rotation invalidates pending flows. One flow per provider/browser cookie; starting a second tab supersedes the earlier flow.
- **Not strictly single-use:** concurrent replay before cookie deletion, or replay of a copied signed cookie until expiry, is not stopped by a server ledger. Authorization codes must be one-time at Google/Meta. Google additionally uses PKCE S256. Do not describe browser-cookie deletion as atomic replay prevention.
- Provider code exchange uses POST form bodies, profile requests use Bearer authorization headers; Facebook also uses `appsecret_proof`. Requests have a 10-second timeout and refuse redirects. Provider error bodies/code/token/secret/SQL are never logged or reflected.
- Same `signJwt` function and shared `setAuthCookie` as password login/register: `auth_token`, HttpOnly, same Secure setting, SameSite=Lax, Path `/api/v1`, Max-Age 604800. Existing JWT expiration config retained.
- `request-security.ts` unchanged: GET callbacks already bypass origin write gate. No exemption for POST or other routes added. State handles login CSRF; no-store/no-referrer security headers remain.
- Reverse proxies/access logs are outside this code: redact callback query strings and never capture token-exchange bodies. Production needs HTTPS and appropriate edge abuse limits.

## Environment and provider consoles

New variables (all API/server-only):

| Variable | Dev value / purpose |
| --- | --- |
| `API_PUBLIC_URL` | `http://localhost:3000` (browser web origin with `/api` proxy) |
| `WEB_URL` | `http://localhost:3000` |
| `GOOGLE_CLIENT_ID` | OAuth Web application client ID |
| `GOOGLE_CLIENT_SECRET` | Google client secret |
| `FACEBOOK_APP_ID` | Meta app ID |
| `FACEBOOK_APP_SECRET` | Meta app secret |

Both URL values must be absolute HTTP(S) origins without userinfo/path/query/fragment. Production requires HTTPS. Each provider is enabled only when these origins and its two credentials are present; partial config does not prevent API startup. Existing production JWT_SECRET requirement is unchanged. Use a strong real shared JWT_SECRET, not the development fallback.

Review finding: the inspected dev JWT/database credential values match pre-existing repository example values (values intentionally not reproduced here). Replace those defaults before enabling externally reachable OAuth or deploying beyond isolated dev; do not treat the examples as secrets.

API container receives these six variables and existing JWT_SECRET/JWT_EXPIRES_IN/COOKIE_SECURE plus CORS_ORIGIN via Compose. Examples contain names/placeholders only. The HTTP development Compose setup defaults to `COOKIE_SECURE=false`; production code always forces Secure. Nothing has been deployed/restarted.

### Same-origin development proxy

The web client defaults to relative `/api/v1`. Set `VITE_API_BASE_URL=/api/v1`
in existing `apps/web/.env` files too; an old absolute value overrides the
default. Vite proxies `/api` to `API_PROXY_TARGET` (host default
`http://localhost:4000`, Compose `http://api:4000`). This server-only variable
is not a browser URL and must never be used as `API_PUBLIC_URL`.

With the proxy, `API_PUBLIC_URL` and `WEB_URL` must both be the **same canonical
browser origin**, e.g. `http://localhost:3000`, or (where the provider permits
HTTP IP callbacks) `http://100.112.244.40:3000`. Begin OAuth on that origin.
Only one canonical origin is configured at a time. Other allowed origins can
use password authentication but must switch to the canonical origin before
starting OAuth. Do not rewrite callback hosts from request headers.

Start is a full-page navigation to
`/api/v1/auth/oauth/google/start` (or `facebook`). The host-only state cookie
has path `/api/v1/auth/oauth/<provider>/callback`; both that callback and start
must pass through the same browser host/proxy. Cookies do not isolate ports,
but relying on that is not a valid multi-origin OAuth deployment: changing
localhost to a LAN/Tailscale host loses state, and a non-forwarded API callback
port is unreachable. Pointing `API_PUBLIC_URL` at internal `api:4000` or the
old public API port defeats single-port forwarding.

The proxy preserves Origin. Explicitly allow every password-login browser
origin in `CORS_ORIGIN`, including scheme and port, e.g.
`http://localhost:3000,http://192.168.1.27:3000,http://100.112.244.40:3000`.
This remains the CSRF write gate even though browser CORS is no longer needed
for same-origin requests. Foreign origins stay 403 `UNTRUSTED_ORIGIN`; no
wildcard, Host inference, header rewriting or blanket `trust proxy` is added.
HTTP IP development needs `COOKIE_SECURE=false` for both session and state
cookies. Production needs HTTPS and always Secure. A proxied development API
shares its existing per-process/IP login limiter across proxy clients; do not
trust arbitrary forwarded IP headers to work around that limit.

Absent provider credentials, discovery returns
`{"success":true,"data":{"google":false,"facebook":false}}`; the merged UI
disables both buttons. Real provider policy/consent flows remain unverified.
Production static hosting needs its own reviewed HTTPS `/api` reverse proxy;
building the web app does not deploy Vite's proxy.

Register exact authorized redirect URIs:

- Google Cloud Console → Web application → Authorized redirect URIs: **`http://localhost:3000/api/v1/auth/oauth/google/callback`**
- Meta for Developers → Facebook Login → Valid OAuth Redirect URIs: **`http://localhost:3000/api/v1/auth/oauth/facebook/callback`**

The web destination is `http://localhost:3000/auth/callback`, **not** either provider's redirect URI. Ensure the Meta app's Web OAuth login/strict redirect settings and app-mode/test-user access are configured. If Meta enforces HTTPS for the chosen app configuration, use a reviewed HTTPS dev origin/tunnel and update API_PUBLIC_URL + the exact registered URI; the API cannot bypass provider policies.

Meta Graph API is pinned to **v27.0**. Review version availability/retirement on deployment. References:

- [Meta User reference](https://developers.facebook.com/docs/graph-api/reference/user/) — app-scoped ID, email and verification fields.
- [Meta manual server login](https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow/) — authorization-code flow.
- [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) — code flow/UserInfo/email verification.

## Migration and verification boundary

Generated SQL, unchanged:

```sql
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "google_subject" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "facebook_subject" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_google_subject_key" UNIQUE("google_subject");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_facebook_subject_key" UNIQUE("facebook_subject");
```

Preserves existing rows/hashes, adds nullable identifiers, no backfill or data deletion. Conventional unique constraints are approved for the small dev users table. Index creation/ALTER TABLE take locks: for a large/live database, review maintenance/lock timeouts or an explicitly planned concurrent-index deployment. This is not a zero-lock migration. Reverting password_hash to NOT NULL after OAuth signup requires an explicit data policy; no destructive downgrade is supplied.

`npm run test:oauth --workspace @multi-gym/api`:

- State/config unit tests without DB.
- Generated migration applied **only to a disposable database**, with pre-migration user fixture; checks existing hashes/gates/data and both unique constraints.
- Real app/router/controller/service/DB tests with mocked Google/Meta HTTP: create/re-login/link rules, email missing/unverified, status/password gate, NULL-password rejection, signed state errors/expiry, denial, HTTP failures, cookie properties, provider enablement, concurrency and transaction rollback.

Related regression: `test:security` and `test:gym-onboarding`; typecheck API/tests and root lint. Test runner may load credentials into memory from the existing env files, but redirects DATABASE_URL to the `postgres` administrative database before suites create uniquely named disposable databases. No shared-app database writes/migration/seed/push.

Only real provider credentials/console setup can validate consent screens, actual token/profile responses, Meta app mode/review/permissions and current HTTP redirect policy, real account email availability, one-time provider-code enforcement, and browser SameSite/Secure behavior across real navigations. Mock tests do not establish those facts. Browser frontend implementation is a separate task.

### Observed checks in the OAuth worktree

Executed on Node **v22.22.1**; Node 20 itself and real-provider browser login were not run. Database suites used disposable databases and cleaned them up.

| Command (API scripts use `--workspace @multi-gym/api`) | Final output/result |
| --- | --- |
| `npm run test:oauth` | Unit: `# tests 3`, `# pass 3`, `# fail 0`; `PASS: OAuth migration preserves legacy rows/passwords/gates; nullable password and both unique provider constraints verified.`; `PASS: 17 OAuth full-app HTTP/DB groups (mocked providers, disposable database).` |
| `npm run test:security` | Unit: `# tests 12`, `# pass 12`, `# fail 0`; `PASS: 13 QA-01 full-app HTTP/DB groups, 66 private routes.` |
| `npm run test:admin-users` | `PASS admin users: 8 groups` |
| `npm run test:gym-onboarding` | `PASS: 12 Gym write/onboarding cases on full migration chain.`; `PASS: 12 staffing regression cases.` |
| `npm run test:gym02` | `PASS: GYM-02 full-app acceptance; 49 HTTP checks, 16/16 Gym endpoints, real login/password flow, isolated DB.` |
| `npm run test:packages` | `PASS: 20 PKG-01 HTTP/database cases (forward).`; `PASS: 13 PKG-01 full-app HTTP checks, all 7 Package endpoints with real login/cookie.` |
| `npm run typecheck` (root/all workspaces) | Exit 0 |
| `npm run typecheck:tests` | Exit 0 |
| `npm run lint` (root) | Exit 0, no warnings |
| `git diff --check` | Exit 0 |

Tests were written before implementation: the first state test run failed with `ERR_MODULE_NOT_FOUND` as expected. Initial API typecheck/OAuth integration also found the unbuilt `@multi-gym/shared` workspace; fixed by `npm run build --workspace @multi-gym/shared` (exit 0). Test typecheck then exposed three existing test fixtures assuming non-null hashes; explicit assertions were added and their regression suites rerun successfully. No skipped/blocked test remains among the listed checks. No full unrelated business/e2e suite or performance timing proof was claimed.

A credential-value scan found existing dev defaults in baseline examples; after keeping the newly added API JWT example blank, a diff/new-file scan passed: `PASS: no environment secret values in added lines or new files.` No actual secret values are recorded in this report.
