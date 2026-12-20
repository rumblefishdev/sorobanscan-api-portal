# One sign-in and one dashboard for every API

Design, 2026-11-17. Step 2 of the plan in `2026-11-17-api-hub-design.md` ("Step 1 of 3"), widened
by akot the same day: the Prices API portal stops having a sign-in of its own and moves, whole,
into this repo. x402 joins later (decision 7).

## Intent

A developer signs in once, at `https://sorobanscan.com/api/login`, with Discord, and lands on one
dashboard at `/api/dashboard` with a tab per product: Prices API, x402 Facilitator, and later ones.
In each tab they get, see and revoke that product's API key. Today each product has its own
Discord application, its own sign-in and its own session cookie on its own host, so a developer
signs in twice and the hub can't show one account.

## Decisions made with akot (2026-11-17)

1. **The products' backends stay; only the sign-in is shared.** Prices keeps its keys in API
   Gateway and its usage in its AWS account; x402 keeps its registry in PostgreSQL on its server.
   Each stops doing Discord sign-in and sessions and instead trusts the hub's sign-in.
2. **The shared sign-in runs in AWS**, under `sorobanscan.com/api/…`, in the account and region
   that already hold the explorer's CloudFront distribution and Prices (`eu-central-1`). Not in
   x402's backend, not in Prices' Lambda: the hub's sign-in must not fail with one product.
3. **Only members of Stellar Developers who have cleared Membership Screening can sign in.** An
   account that isn't a member, or is still `pending`, is not signed in and is told why, as the
   Prices portal does today.
4. **No key is issued on sign-in.** In each product's tab an account without a key sees
   "Get API Key"; only that button issues one. (Prices issues on first sign-in today; that ends.)
5. **The hub opens with Prices; x402 follows.** The hub and the shared sign-in go public together
   with the Prices tab. The x402 tab and the hub's x402 "Live" claims are off behind a build
   switch until x402 opens (stellar-x402 0126, 0107, 0090). This replaces step 1's "the designed
   hub stays behind Basic Auth until x402 opens".
6. **Backend for Frontend (BFF).** The browser talks to one backend, the hub's, on the hub's own
   origin. It holds the session in an `HttpOnly` cookie and calls each product's backend
   server-to-server with a short signed token that says who the user is. No token reaches the
   browser; the products' dashboard endpoints are no longer called by browsers.
7. **First one repo with the Prices portal moved in and working; x402 later.** The priority is
   this repo serving the Prices portal (its landing, docs and quick start at `/api/prices-api/…`,
   its dashboard as the Prices tab) on the shared sign-in. stellar-x402's 0106 is paused: its own
   sign-in is not deployed, and x402's move to this model is a design and plan of its own later.
8. **The hub's text stays as designed** when it opens, apart from what the x402 switch turns off
   (decision 5): the endpoints, placeholders and FAQ answers the step-1 design lists as untrue
   are akot's to change later.
9. **The hub gets the Prices portal's analytics**: the explorer's Google Tag Manager container and
   the HubSpot consent banner, as the Prices portal loads them, on every page of the app; the
   privacy policy covers them.
10. **No preview address.** akot, 2026-11-17: the app goes straight to its real addresses
    (`/api/`, `/api/prices-api/`) at the switch and is tried there; the way back is the
    CloudFront change reverted, with the old Prices portal untouched in the bucket (below).

## Approaches considered for decision 6

- **Tokens in the browser** (an identity provider and resource servers, the OIDC pattern): the
  page holds short per-product tokens and calls each product directly. Every product needs CORS
  for `Authorization`, a stolen token is usable until it expires, and the one-time permission to
  issue a key travels through the browser.
- **BFF (picked)**: the session stays server-side; products verify one signed token from one
  caller. Recommended for browser apps by the IETF draft "OAuth 2.0 for Browser-Based
  Applications". Costs one more hop per dashboard call, and the BFF being down takes the
  dashboard down, which the token approach shares in practice (no new tokens).
- **Checking the session at the edge** (CloudFront or API Gateway forwards identity): the edge is
  the explorer's distribution, which turns every 403/404 into `index.html` and allows one
  function per behaviour; the gate logic doesn't fit there.
- Ruled out: products asking the sign-in service about every request (coupling and latency with
  nothing gained over BFF); one cookie read by every backend (`Domain=sorobanscan.com` sends it to
  every subdomain, and one secret would sit in three systems); a hosted identity provider (Auth0,
  Clerk; Cognito needs OIDC and Discord gives OAuth2 only): the gates are ours to write anyway,
  and Discord IDs would go to another company.

## Goals

- One Discord application, one sign-in, one session, one dashboard, a tab per product.
- The gates are as strong as today's in both products: membership and screening at sign-in;
  membership, screening and account age read again, from a fresh Discord answer, when a key is
  issued (Prices ADR 0010 §8, stellar-x402 0106 decision 7).
- Each product keeps its own key rules (below) and its own data; the hub holds no key.
- Existing Prices keys keep working and show up in the Prices tab: both products already name an
  account by its Discord ID.
- Adding a product later is: a backend that implements the dashboard contract, a tab, a switch.

## Non-goals

- Moving where keys live or changing how products authorise their paid APIs.
- Accounts other than Discord; email; teams.
- A public API on the BFF for anyone but the hub's page.

## Anti-goals

- A key issued without a fresh Discord answer, or to an account the gates refuse.
- A token, a session secret or a key in browser storage, in a URL, or in a log.
- The Prices portal's users locked out at the cutover, or sent round a redirect loop.
- x402 shown as live before it opens.

## Constraints (read in the repos, 2026-11-17)

- `sorobanscan.com` is the explorer's CloudFront distribution (`soroban-block-explorer`,
  `infra/src/lib/stacks/delivery-stack.ts`). Every `/api*` path is static or a redirect today; no
  behaviour has a dynamic origin. The distribution turns every 403 and 404 into `index.html` with
  200, for every behaviour. Changes to it deploy from that repo only.
- `/api/login` and `/api/dashboard` are permanent `301`s to `/api/prices-api/login` and
  `/api/prices-api/dashboard` (explorer task 0670, decision 9); browsers that followed one keep it
  cached. `/api/hub/*` is unused (today a `302` to `/api/`).
- Prices' portal backend is inside its API Lambda (Rust, axum) behind API Gateway on
  `prices-api.sorobanscan.com`, routes under `/api/` (`auth`, `key`, `usage`, `config`), session
  cookie host-only on that host. Its keys are API Gateway keys named `discord-<id>-key`; revoke
  disables; a new key after a revoke waits for the next calendar month (UTC); usage comes from
  `GetUsage`. ADR 0010 records why each gate exists.
- x402's portal backend is `apps/portal` (Express) on the Hetzner server behind a Cloudflare
  Tunnel at `x402-portal.sorobanscan.com`; registry `api_keys` with a sealed, re-showable copy
  (`api_key_copies`); one active key per `discord:<id>`; revoke-then-issue is not capped
  (0106 decision 14, open). Its Discord sign-in code (`discord.ts`, `eligibility.ts`, `cookies.ts`,
  `tokens.ts`) is the closest model for the BFF's sign-in.
- The hub page is `sorobanscan-api-portal` (React 19, Vite 8, react-router 8), built for `/api/`.

## Design

### The pieces

```
browser ── sorobanscan.com/api/            hub page (static, S3)       /, /login, /dashboard/…
        └─ sorobanscan.com/api/hub/*  ──▶  BFF (Lambda, eu-central-1)  sign-in, session, proxy
                                             ├─▶ prices-api.sorobanscan.com  (Prices' backend)
                                             └─▶ x402-portal.sorobanscan.com (x402's backend)
```

- **The hub page** gains `/login`, `/dashboard` (and `/dashboard/prices`, later `/dashboard/x402`),
  `/privacy-policy`, and the Prices portal's pages under `/prices-api/` (below).
- **The BFF** is a Node 22 Lambda (TypeScript, like x402's portal backend, whose sign-in code it
  starts from) with a function URL as the origin of one new CloudFront behaviour, `/api/hub/*`,
  with caching off and cookies, query and headers forwarded. Its code and its infrastructure
  (CDK) live in `sorobanscan-api-portal`; the behaviour lives in the explorer's delivery stack.
- **The products' backends** each implement the dashboard contract below and verify the BFF's
  token. Their own sign-in, session and CORS for the portal go away after the cutover.

### The session

- Discord OAuth2 with exactly `identify` and `guilds.members.read`, a signed `state`, PKCE (S256)
  and a short-lived signed cookie holding the nonce and the verifier (both products' existing
  scheme). One new Discord application, registered by akot, with the callback
  `https://sorobanscan.com/api/hub/auth/callback` and a localhost one for development.
- At the callback with `action=signin`: the member answer must say member and not `pending`;
  otherwise no session, and the page says `not_member`, `pending_rules` or `unknown` (Discord
  failed; never reported as "not a member").
- The session is a signed cookie, `Path=/api/hub`, `HttpOnly`, `Secure`, `SameSite=Lax`, 24 hours,
  holding the Discord ID, the username and the expiry. No table. The Discord token is dropped.
- Every `POST` to the BFF must carry `Origin: https://sorobanscan.com`.

### Getting a key

1. "Get API Key" in a tab sends the browser to `/api/hub/auth/login?action=issue&product=prices`
   (or `x402`). The BFF starts a Discord round trip with `prompt=none`, so a consented account
   comes straight back.
2. At the callback the BFF reads, with that round trip's token: member, not `pending`, account at
   least 5 minutes old (from the snowflake). Refused: back to the tab with the reason.
3. Passed: the BFF calls the product's `issue` endpoint with a token whose `act` is `issue`, made
   then and good for 60 seconds. The product applies its own rules (one active key; Prices' month
   cap) and answers issued, already has a key, or refused with a reason.
4. The browser lands on the tab with the outcome in the address (`?issue=…`), read once and taken
   off, as both portals do today.

### The token the BFF gives products

- A JWT signed ES256 by an AWS KMS key (the private key never leaves KMS), `kid` in the header.
- Claims: `iss` `https://sorobanscan.com/api/hub`, `aud` the product (`prices`, `x402`), `sub`
  `discord:<id>`, `name` the username, `iat`, `exp` (60 s after `iat`), `jti`, and `act`: `read`
  for everything but issuing, `issue` only from step 3 above.
- Products verify signature, `iss`, `aud`, `exp` and `act` against a public key they are
  configured with (a list, by `kid`, so the key can be rotated); the BFF also publishes it at
  `/api/hub/jwks.json`. No product holds a secret of the hub's.
- The BFF→product call goes over HTTPS to the product's public hostname, on paths no browser page
  calls, with the token in `Authorization: Bearer`.

### The dashboard contract (each product's backend)

Under a prefix of the product's choosing (`/hub/v1/` suggested), with the token above:

| Call | `act` | Answer |
|---|---|---|
| `GET  /account` | read | the account's key state (`none`, `active`, `active_unshowable`, `revoked`), whether a new key can be had and when, and a product-specific `details` object for its tab |
| `POST /key/reveal` | read | the key, if the product can show it again |
| `POST /key/revoke` | read | revoked; holds from the product's next request |
| `POST /key/issue` | issue | `issued`, `has_key`, or `refused` with a reason the tab can show |

Prices' `details`: plan and tier, used / remaining / limit for the period, the re-issue date after
a revoke (today's `/api/usage`, `/api/key`, `/api/config`). x402's: none until 0107 brings quota.
The BFF exposes the same calls to the page as `/api/hub/<product>/…`, adding the session check and
nothing else.

### The Prices portal moves in

- The Prices portal (`stellar-prices-api`, `web/portal`, React 19 with MUI) is copied into this
  repo's app and served from the same bundle at `/api/prices-api/`, `/api/prices-api/docs` and
  `/api/prices-api/quick-start`, looking and reading as it does today. Its MUI and theme load
  only on its routes (a separate chunk), so the hub's own pages don't carry them.
- What changes in it: its "Sign in" and "Get API Key" go to the hub (`/api/login`,
  `/api/dashboard/prices`); its dashboard becomes the Prices tab, fed by the BFF instead of
  calling Prices' backend from the browser; its `/login`, `/dashboard` and `/privacy-policy`
  routes send the browser to the hub's (with `?from=prices`, see the cutover). Its API reference
  keeps reading the OpenAPI document from Prices' public API.
- Locally, `pnpm dev` serves it at `http://localhost:5173/api/prices-api/`.
- After the switch `web/portal` in `stellar-prices-api` is removed by a PR there; until then it
  stays as the fallback (cutover step 3 is reversible).

### The page

- `/api/login` and `/api/dashboard` look like the Prices portal's sign-in and dashboard (akot,
  2026-11-17, from a screenshot of the Prices dashboard): the Prices theme and its components
  (`LoginCard`, `Callout`, the dashboard panels), not the hub's style. They are a third tree in
  the boot, beside the hub and the Prices pages.
- `/api/login`: the Prices login card, "Sign in with Discord", who may sign in (Stellar
  Developers members who have cleared screening), the refusal reasons in words.
- `/api/dashboard`: a navbar as the Prices dashboard's (Dashboard, Quick start, OpenAPI Docs,
  the Discord username, Sign out); tabs "Prices API" and "x402", x402 marked "Coming soon" and
  inert while it is off (decision 5); each tab shows its key state, "Get API Key" when there is
  none, show / copy, revoke after a second click, and its `details`. The Prices tab reproduces
  what the Prices portal's dashboard shows today (key card, monthly usage, rate limit). Signed
  out, the dashboard sends the browser to `/login`.
- The hub's top bar: "Log in" in place of "Browse APIs" (akot, 2026-11-17) while signed out,
  "Dashboard" while signed in. Its section links point at the hub (`/api/#products`), not at the
  current page.
- A build switch per product (`VITE_PRODUCTS=prices` now, `prices,x402` when x402 opens) turns a
  product's tab, its hub tile's "Live" and the "N APIs live" count on and off. Everything else
  on the hub keeps the design's text (decision 8).
- The explorer's GTM container and the HubSpot consent banner load on every page of the app, as
  in the Prices portal's `index.html` (decision 9).

### The cutover (decision 5)

In this order, each step reversible on its own:

1. **BFF and sign-in** deployed and the CloudFront behaviour `/api/hub/*` added. Nothing links to
   it yet; its sign-in admits members only. Tried with the new Discord application by calling
   its sign-in directly.
2. **Prices' contract** (in `stellar-prices-api`) deployed beside its existing portal routes, so
   the old portal keeps working; the Prices tab tried against it.
3. **The switch**, tried right after on production (decision 10). The app's bundle is uploaded
   under the bucket's `api/index.html` and `api/assets/`, never under `api/prices-api/`, so the
   old Prices portal's files stay where they are; then the explorer serves `/api`, `/api/`, `/api/assets/*`, `/api/login`,
   `/api/dashboard*`, `/api/privacy-policy` and `/api/prices-api/*` from the hub bundle, removes
   its own hub page. Reverting this explorer change brings the old hub and the old Prices portal
   back at once. The behaviours for `/api/prices-api` and `/api/prices-api/*` add the response
   header `X-Robots-Tag: noindex` (akot, 2026-11-17): today the Prices portal's own `index.html`
   carries `noindex`, and in the shared bundle the static HTML is the hub's, so the Prices pages
   set it only from JavaScript, which crawlers don't reliably honour. The hub's own addresses get
   no such header. In the moved Prices pages, `/api/prices-api/login`
   and `/api/prices-api/dashboard` send the browser to `/api/login?from=prices` and `/api/dashboard/prices`. Never to a bare
   `/api/login`: a browser holding the old cached `301` from `/api/login` to
   `/api/prices-api/login` would loop; the query makes it a different URL. The same holds for
   every route in the explorer's `PRICES_PORTAL_LEGACY_ROUTES` the hub takes over:
   `/api/privacy-policy` is served by the hub too, and the Prices portal's own policy page sends
   the browser to `/api/privacy-policy?from=prices`.
4. **Prices' old sign-in removed** a release later: its `auth` routes, session and CORS for the
   portal, its Discord application retired.
5. **x402**, not in this design's plan (decision 7): `apps/portal` implements the contract instead
   of its own sign-in (stellar-x402 0106), and `VITE_PRODUCTS` gains `x402` when x402 opens.

### Privacy

One privacy policy at `/api/privacy-policy` replaces the Prices portal's, starting from its text:
what the hub keeps (the session cookie with Discord ID and username, 24 hours; logs naming
`discord:<id>`), Google Analytics through the explorer's GTM and the HubSpot consent banner
(decision 9), and what each product keeps (Prices: its API Gateway key named by the Discord ID,
usage). It must be live before the switch (step 3); x402's part (the registry row, the sealed
copy) is added before x402's tab opens.

### Logs and operations

- The BFF logs sign-in, refusals and every key event with `discord:<id>`, never a token, a key, a
  secret or a cookie. CloudWatch, in the account above.
- Secrets (Discord client secret, session signing key) in Secrets Manager; the token key in KMS.
- Rate limits on the sign-in routes: each callback with a made-up code costs a Discord request.

## Calls made by Claude, for akot to check

- The BFF's prefix `/api/hub/*`, its runtime (Node 22 Lambda, TypeScript) and that its code and
  CDK live in `sorobanscan-api-portal`.
- ES256 tokens signed in KMS, 60 seconds, products configured with the public key.
- The contract's four calls and its `details` object.
- `Get API Key` keeps a Discord round trip (`prompt=none`), as both portals do today, rather than
  trusting a sign-in up to 24 hours old.
- Account age is read only when a key is issued, not at sign-in.
- The cutover order, and `?from=prices` on every taken-over legacy route to avoid the
  cached-redirect loop.
- The Prices portal moves into the same app and bundle (not a second app), keeping MUI on its
  routes only; `web/portal` in stellar-prices-api is removed only after the switch.
- The app's bundle never overwrites the old Prices portal's files, so the switch can be undone
  by reverting the explorer's change alone.
- One privacy policy at `/api/privacy-policy`.

## Left to the builder

- Exact route names inside each product, the `details` shapes, the page's components.
- How the Lambda is packaged and deployed, and the CloudFront policies for the behaviour.
- The rate-limit mechanism (per-instance memory is weak on Lambda).
- How the Prices portal's dashboard components are carried into the Prices tab.

## Found in review of the local sign-in (2026-11-17), for stages 2 and 3

- **Start "Get API Key" with a `POST`, not a `GET`.** `GET /api/hub/auth/login?action=issue&product=…`
  with `prompt=none` lets any site trigger an issue for a signed-in visitor with one link: a
  top-level navigation carries `Lax` cookies and Discord returns without a screen, which breaks
  decision 4. A form `POST` checked against `Origin`, answering 303 to Discord.
- **Bind the issue to the session**: `action=issue` requires a session, and the callback refuses
  unless Discord's id equals the session's (a visitor who switched Discord accounts would
  otherwise get a key for another account).
- **The BFF keeps its own product allowlist** (it can't see the build's `VITE_PRODUCTS`), parsed
  once like `action` and signed into both halves of the sign-in.
- Refusals at the callback go to `/api/dashboard/<product>?issue=<reason>` for an issue,
  `/api/login?signin=<reason>` for a sign-in; the account-age gate applies to issues only.
- `/api/hub/<product>/*` answers 401 without a session (never 403 or 404); key events are logged
  with `discord:<id>`.
- The page's `useSession` gains a `failed` state with a timeout (a `/me` that errors must not
  send a signed-in visitor to `/login`), before the switch.
- Lambda: `handle()` from `hono/aws-lambda` behind a function URL (payload v2 keeps every
  `Set-Cookie`; ALB single-value mode keeps only the first), settings required at init (no 503
  mode), `HUB_PUBLIC_ORIGIN` required; a timeout of at least 15 s, under CloudFront's origin read
  timeout; rotating `HUB_SESSION_SECRET` signs everyone out.
- CloudFront `/api/hub/*`: caching disabled, all viewer headers but Host. The distribution turns
  every origin 403/404 into the explorer's page with 200, including the function URL's own; with
  origin access control a `POST` with a body needs `x-amz-content-sha256` from the client. Try
  sign-out and stage 2's `POST`s through CloudFront; the page treats a non-JSON 200 from
  `/api/hub/*` as a failure.
- Rate limits on `/api/hub/auth/*` (a WAF rate rule or reserved concurrency).
- At the switch, bare `/api/login` and `/api/dashboard` are still the explorer's cached `301`s in
  some browsers: the moved Prices pages' `?from=prices` redirects (not built yet) are the way
  back, and step 1 is verified through `/api/hub/me`, not the landing page.

## Stage 2 decisions (akot, 2026-11-18)

11. **A local hub works on production's Prices.** `pnpm dev` shows the Prices tab with the real
    key and usage from Prices' production backend, as the moved Prices pages already do through
    the dev proxy. No Prices backend runs locally.
12. **A shared secret signs the tokens, not KMS** (akot, 2026-11-18, replacing a KMS/ES256 draft:
    less code on both sides, about $0.40 a month). One random secret in AWS Secrets Manager,
    `sorobanscan-hub/production/prices-token`, JSON `{"current": <base64 32 bytes>, "previous"?:
    <base64>}`. The BFF signs each token with `current` (HMAC-SHA256); Prices accepts `current` or
    `previous`, so the secret can be changed without a gap. Both read it through their AWS role;
    the local BFF through the developer's AWS credentials (`AWS_PROFILE`), as Prices' local
    backend reads its OAuth secret. Only people who can read that secret in AWS can mint a token,
    the same people who already administer Prices' keys. It is never in a file or in git.
15. **The token format** (this replaces "A JWT signed ES256 by an AWS KMS key" in "The token the
    BFF gives products"; claims and their meaning stay): `v1.<payload>.<mac>`, where `payload` is
    base64url (no padding) of the claims' JSON and `mac` is base64url of
    HMAC-SHA256(secret, `sorobanscan-hub/prices-token/v1` ‖ 0x00 ‖ ASCII(payload)). `act` is one
    of `read`, `reveal`, `revoke`, `issue`, one per call. Test vector, which both sides pin:
    secret base64 `AQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=`, claims
    `{"iss":"https://sorobanscan.com/api/hub","aud":"prices","sub":"discord:80351110224678912","name":"nelly","iat":1795000000,"exp":1795000060,"jti":"AAECAwQFBgcICQoLDA0ODw","act":"reveal"}`
    (exactly these bytes), token
    `v1.eyJpc3MiOiJodHRwczovL3Nvcm9iYW5zY2FuLmNvbS9hcGkvaHViIiwiYXVkIjoicHJpY2VzIiwic3ViIjoiZGlzY29yZDo4MDM1MTExMDIyNDY3ODkxMiIsIm5hbWUiOiJuZWxseSIsImlhdCI6MTc5NTAwMDAwMCwiZXhwIjoxNzk1MDAwMDYwLCJqdGkiOiJBQUVDQXdRRkJnY0lDUW9MREEwT0R3IiwiYWN0IjoicmV2ZWFsIn0.aeS9_nACshTGuf2Afv4wbQhvLR-f64XCX0OVmmngofE`.
16. **Prices' Cloudflare rules** (task 0340: WAF bot rules, `X-Edge-Secret`) must let the BFF's
    server-to-server calls through; to agree with that task's owner before those rules land.
13. **Prices' contract goes to production in stage 2**, beside its existing portal routes, through
    Prices' own task, branch, pull request and deploy. Nothing but the BFF calls it, so today's
    portal users see no change.
14. **Testing on real data:** issuing and revoking in the Prices tab act on the tester's real
    Prices key; a revoke holds back a new key until the next calendar month (UTC), so revoke is
    tried with a second Discord account or last.

## x402 joins (the cutover's step 5; design approved by akot, 2026-11-18)

x402's keys are issued from the hub exactly as Prices' are. Its backend's half is stellar-x402's
task 0106 ("The hub's contract", decisions 23-33 there); this is the hub's half.

**Approach.** Prices' contract carried over one for one. Considered and dropped: a contract of
x402's own shape (a second client and a second tab's logic here for no gain), and x402 keeping
its own sign-in beside the hub's (two ways in, for a sign-in nobody uses).

17. **x402's backend implements the same four calls**, at
    `https://x402-portal.sorobanscan.com/api/hub/v1` (`X402_HUB_API`, production's by default),
    with the same answers and error codes as Prices (stellar-prices-api,
    `docs/runbooks/hub-contract.md`), apart from: no `503 hub_unconfigured` (its secret is read
    at start), `details` is `{"showable": bool}` and holds no use (stellar-x402 0107), and
    `reveal` answers `409 key_not_viewable` for a key it holds no copy of.
18. **A token for x402 differs from one for Prices in `aud` (`x402`) and in the MAC's context
    (`sorobanscan-hub/x402-token/v1`)**, so neither product accepts the other's. The signer takes
    the product; the format, the claims and their order stay decision 15's. A test vector of
    x402's own is pinned on both sides (`bff/test/token.test.ts` here, `apps/portal` there),
    with decision 15's secret and claims but `"aud":"x402"`.
19. **A secret of its own, `sorobanscan-hub/production/x402-token`**, in the same JSON as
    decision 12. The BFF reads it as it reads Prices' (locally through `AWS_PROFILE`; its role's grant
    comes with the BFF's own deploy, which this repo doesn't hold yet); x402's backend
    reads a copy an admin puts in a file on its server (akot, 2026-11-18), and holds no AWS
    credentials. Changing it: Prices' four steps, with a restart of x402's backend where Prices
    recycles its Lambda.
20. **A new x402 key after a revoke waits for the next calendar month (UTC)**, as Prices' does
    (akot, 2026-11-18); the tab's Regenerate revokes and issues nothing.
21. **One client for every product** (`bff/src/products/`), taking the product's name: its own
    failures are `<product>_busy` and `<product>_unavailable`, so Prices' codes stay as they are.
22. **`x402` is opt-in on both sides of the build**: `HUB_PRODUCTS` for the BFF (default
    `prices`), `VITE_PRODUCTS` for the page (decision 5). Production stays on Prices alone until
    x402 opens; the tab is tried from a local hub on production's x402 backend, as decision 11
    has it for Prices.
23. **The x402 tab** (`src/account/x402/`), from the Prices tab's parts: the key's card, Show and
    Copy (absent when `showable` is false), "Get API Key", Regenerate; no use; two tiles, "pubnet
    needs the key" and "testnet needs none".
24. **The privacy policy gains x402's paragraph** (the registry's row naming the Discord id, the
    key's sealed copy, deleted on revoke), shown when `VITE_PRODUCTS` names `x402`.
25. **Cloudflare:** Browser Integrity Check is off for `x402-portal.sorobanscan.com`
    (`soroban-infrastructure`), since the BFF is a server and would be answered 1010; decision
    16's points hold for this host too.

Not here: the hub checking membership in the background (a pull request of its own).

## The pages for everybody, and the sign-in's window (akot, 2026-11-19)

Asked for by akot on 2026-11-19 and built the same day, with no design of their own. Recorded
here because 27, 28 and 30 replace what is written above.

26. **The Discord sign-in runs in a second window**, as the Prices portal's does. `/api/login`
    stays, says it is waiting, and takes the outcome from the window, which it checks with `/me`
    before it goes to the dashboard. Where the browser opens no second window the button is the
    plain link, and the round trip runs in the tab as "The session" has it. "Get API Key" on a
    dashboard tab runs in a second window too (akot, 2026-11-20): still the form's `POST` of "Found
    in review of the local sign-in", from the page's origin and with the session, but sent to an
    empty window the page opens. The window lands on the tab's address with `?issue=<outcome>`,
    hands the outcome to the tab and shuts; the tab reads the account again. Nothing changes in the
    backend, and where no window opens the form posts in the tab as before.
27. **One quick start and one API reference for every API**, at `/api/quick-start/<api>` and
    `/api/docs/<api>`, a tab per API, open to everybody and with no `noindex`. This replaces
    `/api/prices-api/docs` and `/api/prices-api/quick-start` in "The Prices portal moves in": those
    two now send the browser to the Prices tab's address, keeping its `#part`. x402's two pages
    are behind `VITE_PRODUCTS`, as its tab is (decision 22); its reference renders
    stellar-x402's `apps/facilitator/openapi.json`, read from GitHub.
28. **The hub's top bar says "Log in" to everybody**, and gains "Quick start" and "Docs". This
    replaces "'Dashboard' while signed in" in "The page": the sign-in page sends whoever is signed
    in on to the dashboard, so the landing page asks the backend nothing.
29. **One bar on every page of the APIs**: the dashboard's, over the quick start, the reference,
    and the Prices portal's landing page and privacy policy, with "Log in" for a visitor who isn't
    signed in. The Prices landing page's own bar (Features, Quick Start, FAQ, Sign in, Get API
    Key) is drawn only by its old sign-in.
30. **The cutover's step 3 serves two more addresses.** The explorer serves `/api/quick-start*`
    and `/api/docs*` from the hub's bundle too, and takes `quick-start` and `docs` out of
    `PRICES_PORTAL_LEGACY_ROUTES`, in the same deploy as the rest of step 3. Until that deploy it
    answers every address under the two with a `301` into `/api/prices-api/…`, the tab's address
    too (`/api/docs/prices` goes to `/api/prices-api/docs/prices`; seen on production,
    2026-11-20), where the Prices pages have no such route and show their landing page. A browser
    keeps a `301`, so neither address is opened on production before the switch, and the hub's
    bundle is not served there without the explorer's change. Links name the tab's address, never
    the bare `/api/quick-start` or `/api/docs`, for the reason step 3 gives for `?from=prices`.
31. **Each section of the hub's landing page is a screen of its own** above the design's 720 px
    breakpoint; the closing panel and phones keep their heights.
32. **The hub's links to this bundle's own pages follow the bundle's prefix** (`VITE_BASE_PATH`):
    the Prices portal, the sign-in, the quick start and the reference. A build for another prefix
    is then the whole app at that prefix. The x402 Facilitator's page and the explorer are other
    apps, at their own addresses whatever the prefix.

