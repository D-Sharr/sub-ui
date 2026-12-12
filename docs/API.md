# API.md — H2 Xray REST Contract & Data Model

> For integration / test AI agents. All `file:line` cites let you jump straight to handler source.
> **Audited against current source** (`src/api.ts`, `src/index.ts`, `src/auth.ts`) — supersedes any older contract mentioning `/types`, `/volumes` or item `type/volume` fields. Those no longer exist.

## 0. Base & Auth

- **Worker name:** `h2-xray` (`wrangler.jsonc:3`), entry `src/index.ts:1`. Local dev: `http://localhost:8787` via `npm run dev` (`package.json:5`).
- **Global gate:** every request passes the proxy-gate middleware (`src/index.ts:12-32`). On a `*.workers.dev` host the worker answers `404 Not Found` unless the request arrives via a front proxy (non-workers.dev `x-forwarded-host`, Vercel headers) or carries header `x-proxy-secret: $PROXY_SECRET`. Test against localhost or the front domain — raw workers.dev URLs intentionally 404.
- **Auth:** cookie `auth_session=valid_admin` (`src/auth.ts:38-44`). Acquired via `POST /api/login`, presented implicitly on browser requests. API guard `authMiddleware` (`src/auth.ts:7`) returns `401 {"error":"Unauthorized"}` without it. UI guard `adminUiMiddleware` (`src/auth.ts:16`) redirects browsers to `/login`.
- **Hash:** `hashPassword()` SHA-256 hex (`src/db.ts`). No salts / bcrypt.
- **MIME:** All JSON APIs return `application/json`. Subscription routes are dual-MIME: `text/plain` for VPN clients, `text/html` for browsers (see §2.4).
- **Happ encryption:** Happ only decrypts with keys embedded in its app (`key01`–`key10`, IV `kkkkkkkkkkkk`). Set `HAPP_ENCRYPTION_KEY_ID` (Worker var/secret) to one of those IDs — default `key01` — and distribute links with `?key=<that id>`. A custom AES key cannot work: Happ would show "key is missing".

---

## 1. Data Model (canonical: `schema.sql:1`)

Only **4 tables** exist:

### 1.1 `regions` (`schema.sql:2`)
```sql
regions(id TEXT PK, name TEXT UNIQUE, vless_format TEXT)
```
- `id` = `crypto.randomUUID()` on insert (`src/api.ts:18`).
- `vless_format` optional template used by key generation: either contains `{UUID}` placeholder or embeds a real `vless://uuid@...` whose UUID segment gets replaced (`src/api.ts:46-61,140-144`).

### 1.2 `items` — V2Ray keys (`schema.sql:9`)
```sql
items(id TEXT PK, region TEXT, v2ray_key TEXT,
      subscription_link TEXT, custom_header TEXT, os_limit TEXT)
```
- `id` deterministic `${SAFE_REGION}${COUNT+1}` — e.g. `SG1`, `SG2` — where SAFE_REGION is `region.toUpperCase().replace(/[^A-Z0-9]/g,'')` and COUNT = items already in that region (`src/api.ts:166-171`). **Not UUID** — impacts `sales.item_id` semantics.
- `v2ray_key`: single URI line or JSON config. Multi-line input from admin UI is split into N separate item rows client-side (`src/admin.ts` submit handler).
- `subscription_link` optional upstream URL whose `Subscription-Userinfo` header is fetched server-side (`src/subscription.ts:33`).
- `custom_header` optional literal `upload=..; download=..; total=..; expire=..` (bytes/seconds) providing custom usage and quota values and a backup expiry (`src/subscription.ts:33`). Built by the admin calculator.
- `os_limit` optional ∈ `['','Android','iOS','Windows','Mac']`, enforced on subscription routes (`src/index.ts:416-428,575-584,642-651`).

### 1.3 `sales` — customer entitlements (`schema.sql:19`)
```sql
sales(id TEXT PK, customer_name TEXT, item_id TEXT,
      start_date TEXT, expire_date TEXT,
      generated_sub_link TEXT UNIQUE, hwid TEXT,
      announce TEXT, announce_url TEXT, profile_lock TEXT,
      hide_servers INTEGER DEFAULT 0)
```
- `id` & `generated_sub_link` both `crypto.randomUUID()` (`src/api.ts:238-239`). The link UUID is the path key for `/book/:link`.
- `item_id` references `items.id` — not FK-enforced; deleting an item orphans sales.
- Sale dates use `YYYY-MM-DD`. The optional `expire_date` is a backup interpreted as end of day in Asia/Yangon (`src/subscription.ts:18`).
- Advanced fields on subscription delivery: `hwid` ↔ request header `x-hwid` exact match (`src/index.ts:408-414`); `announce`/`announce_url`/`profile_lock`/`hide_servers` (JSON boolean inbound, stored `?1:0` `src/api.ts:244,257`) are embedded as `#` body comments (`# Announce:`, `# Announce-URL:`, `# Profile-Lock:`, `# Hide-Servers: true`) — never sent as HTTP response headers (ISP stealth).

### 1.4 `admins` (`schema.sql:34`)
```sql
admins(username TEXT PK, password_hash TEXT)
```

---

## 2. Endpoints

Mounting (`src/index.ts:301-302`): `app.route('/api', authApp)` then `app.route('/api/admin', apiApp)`; `apiApp.use('/*', authMiddleware)` (`src/api.ts:7`) protects everything under `/api/admin`.

### 2.1 Auth (public)

#### `POST /api/login` — `src/auth.ts:25`
Request:
```json
{ "username": "string", "password": "string" }
```
Responses:
- `200 {"success":true}` + `Set-Cookie: auth_session=valid_admin; HttpOnly; Secure; SameSite=Strict; Max-Age=604800; Path=/` (`src/auth.ts:38-45`)
- `400 {"error":"Invalid input"}` if body missing/non-string fields (`src/auth.ts:26-29`)
- `401 {"error":"Invalid credentials"}` if no row matches (`src/auth.ts:47`)

cURL:
```bash
curl -i -X POST http://localhost:8787/api/login \
  -H 'content-type: application/json' \
  -d '{"username":"admin","password":"password123"}'
```

#### `POST /api/logout` — `src/auth.ts:51`
No body. Clears cookie via `deleteCookie(...{path:'/'})`. Response `200 {"success":true}`.

### 2.2 Pages

| Method+Path | Guard | Handler | Response |
|---|---|---|---|
| `GET /` | proxy gate only | `src/index.ts:34` static tourism facade ("Best Places in Myanmar", TripAdvisor-style, no DB) | `text/html` |
| `GET /login` | none | `src/index.ts:304` renders `loginHtml` | `text/html` login form |
| `GET /admin` | `adminUiMiddleware` (`src/index.ts:305`) | renders `adminHtml` SPA | `text/html` or `302 /login` |

Admin SPA behavior (inline JS in `src/admin.ts:41`): tabs Items/Sales/Categories; toast notifications via global `window.showToast(message, type)` defined in the layout shell (`src/ui.ts:26`) supporting `success|error|info|warning`, auto-dismiss 3s (5s for errors), click-to-dismiss. Destructive actions open a centered modal confirmation dialog via `window.showConfirm({title, message, confirmText})` (Promise-based, `src/ui.ts:61` — backdrop blur, Escape/backdrop=cancel, Enter=confirm) then success/error toast: `deleteItem` (`src/admin.ts:602`), `deleteSale` (`src/admin.ts:619`), `deleteCategory` (`src/admin.ts:734`).

### 2.3 Protected CRUD (`Cookie: auth_session=valid_admin` required, else `401 {"error":"Unauthorized"}`)

#### Regions (`src/api.ts:11-70`)

- **GET** `/api/admin/regions` (`src/api.ts:11`) → `SELECT * FROM regions ORDER BY name ASC`. Response: `[ {id,name,vless_format}, ... ]`.
- **POST** `/api/admin/regions` (`src/api.ts:16`) Body: `{name:"string", vless_format?:"string"}`. Insert with `randomUUID`. → `200 {"success":true,"id":"<uuid>"}`.
- **PUT** `/api/admin/regions/:id` (`src/api.ts:23`) Body: `{name?, vless_format?}`. Behavior:
  - `404 {"error":"Region not found"}` if id unknown (`src/api.ts:27`).
  - Renaming cascades: `UPDATE items SET region = new WHERE region = old` (`src/api.ts:43`).
  - If `vless_format` changed to a valid template containing `vless://`, regenerates every item's `v2ray_key` in that region preserving each existing client UUID (`src/api.ts:46-61`). Response includes count: `{"success":true,"regenerated":<n>}`.
- **DELETE** `/api/admin/regions/:id` (`src/api.ts:66`) → `{"success":true}`. Does NOT cascade-delete items.

#### Generate Keys (`src/api.ts:91-147`)

#### **POST** `/api/admin/generate-keys`
Body:
```json
{ "region": "SG", "subscription_link": "https://provider.example/sub" }
```
Behavior: validates region exists and has a `vless_format` template containing `vless://`; fetches the subscription URL server-side with `User-Agent: v2ray` (`src/api.ts:112`); decodes base64 if needed (`decodeSubscription` `src/api.ts:74`); extracts unique client UUIDs from `vless://<uuid>@` lines; applies template per UUID (`{UUID}` placeholder replace, else swap leading UUID).

Responses:
- `200 {"success":true,"count":N,"keys":["vless://...","vless://..."],"joined":"vless://...\nvless://..."}` (`src/api.ts:146`)
- `400 {"error":"..."}` variants: missing params (`src/api.ts:94-96`), unknown region (`98-100`), no template (`102-104`), template lacks `vless://` (`105-107`), fetch failure w/ status (`111-117`), zero `vless://` entries (`120-123`), no extractable UUIDs (`136-138`).

Note: this endpoint does NOT create items — the admin form fills the textarea and one item per key row is created via `POST /items` on save.

#### Items (`src/api.ts:151-221`)

- **GET** `/api/admin/items` (`src/api.ts:151`) → `SELECT i.*, s.id as sale_id FROM items i LEFT JOIN sales s ON i.id=s.item_id ORDER BY i.id DESC`. Non-null `sale_id` means sold.
  Response: `[ {id,region,v2ray_key,subscription_link,custom_header,os_limit,sale_id|null}, ... ]`
- **POST** `/api/admin/items` (`src/api.ts:161`) Body:
  ```json
  { "region":"SG","v2ray_key":"vless://uuid@host:443?...","subscription_link":"https://...","custom_header":"","os_limit":"" }
  ```
  Only `region` + `v2ray_key` required; others default `''`. Server computes deterministic id `SG<n>` (`src/api.ts:166-171`). Response: `{"success":true,"id":"SG1"}`.
- **PUT** `/api/admin/items/:id` (`src/api.ts:182`) Body same shape as POST (all fields re-put). → `{"success":true}`. No 404 check — no-op UPDATE when id missing.
- **GET** `/api/admin/items/:id/expire` (`src/api.ts:300`) resolves the current upstream expiry, with the item's custom expiry as a backup.
  - `404 {"error":"Item not found"}` for an unknown item.
  - `{"expire":null,"expireDate":null}` when expiry is unavailable.
  - `{"expire":0,"expireDate":null}` when the upstream explicitly reports no expiry.
  - For a positive expiry, `expire` is the exact Unix timestamp in seconds and `expireDate` is its `YYYY-MM-DD` date in Asia/Yangon.
- **DELETE** `/api/admin/items/:id` (`src/api.ts:217`) → `{"success":true}`.

cURL Items create with auth:
```bash
curl -X POST http://localhost:8787/api/admin/items \
  -H 'content-type: application/json' -b cookies.txt \
  -d '{"region":"SG","v2ray_key":"vless://uuid@104.27.33.240:443?type=httpupgrade#SG1"}'
```

#### Sales (`src/api.ts:318`)

- **GET** `/api/admin/sales` (`src/api.ts:319`) → `SELECT s.*, i.region FROM sales s LEFT JOIN items i ON s.item_id=i.id ORDER BY s.id DESC`.
  Response: `[ {id,customer_name,item_id,start_date,expire_date,generated_sub_link,hwid,announce,announce_url,profile_lock,hide_servers,region}, ... ]`. Here `expire_date` is the saved backup date or `null`.
- **POST** `/api/admin/sales` (`src/api.ts:344`) Body:
  ```json
  { "customer_name":"alice","item_id":"SG1","start_date":"2026-03-01","expire_date":"2026-04-01","hwid":"","announce":"","announce_url":"","profile_lock":"","hide_servers":false }
  ```
  Omit `expire_date` to create a sale without a backup. The server generates the sale and subscription UUIDs and normalizes `hide_servers` to 0 or 1. Response: `{"success":true,"id":"<uuid>","generated_sub_link":"<uuid>"}` — keep the link; customers fetch `/book/<generated_sub_link>`.
- **PUT** `/api/admin/sales/:id` (`src/api.ts:359`) accepts the same fields as POST. Omit `expire_date` or send an empty value to clear the backup. → `{"success":true}`. No 404 check.
- **DELETE** `/api/admin/sales/:id` (`src/api.ts:382`) → `{"success":true}`.

### 2.4 Subscription Delivery

Shared lookup `fetchSubData(link, DB)` (`src/index.ts:312-335`): JOIN sales→items by `generated_sub_link`, selecting 13 columns incl. `expire_date/start_date`.

VPN-client detection `isVpnClient(ua)` (`src/index.ts:307-310`): UA contains any of `v2ray|happ|sing-box|clash|stash|shadowrocket|quantumult|surge|loon|hiddify|nekobox|karing|streisand|hysteria|v2rayng|v2rayn` (lowercased match).

Browser detection (challenge gating): UA contains `Mozilla|AppleWebKit|Chrome|Safari` (`src/index.ts:406`).

#### `GET /book/:link` — primary customer URL (`src/index.ts:400`)

Order of concerns:
1. `404` text `Subscription not found` if lookup misses (`src/index.ts:403`).
2. **HWID lock** (`src/index.ts:408-414`): if `sales.hwid` set, request header `x-hwid` must equal it exactly. Mismatch → browser: styled HTML `Device Not Allowed` page (403); client: `text/plain '403 Forbidden: HWID mismatch.'`.
3. **OS lock** (`src/index.ts:416-428`): if `items.os_limit` set, UA must contain matching token (`android` / `iphone|ipad|ios` / `windows` / `macintosh`). Mismatch → same 403 branch, HTML mentions `strictly locked to <os>`.
4. **VPN client**: only a Happ UA with a matching `?key=<HAPP_ENCRYPTION_KEY_ID>` receives a subscription. Happ without `key` returns `404 Not Found`; every non-Happ VPN client with a valid key receives the verification HTML and, after verification, the detail-card JSON instead of subscription content. The Happ plaintext input is built by `buildSubscriptionBody`:
   - JSON keys returned verbatim (not encoded);
   - otherwise comment preamble `# Profile-Title: ...`, `# Subscription-Userinfo: ...`, `# Profile-Update-Interval: 8`, plus announce/lock lines, then the key — all `btoa()`-encoded as one payload.
   - Happ receives AES-128-GCM Base64 ciphertext and the separate Base64 GCM tag in the required `encrypt-tag` response header.
   - `Subscription-Userinfo` uses the current upstream `expire` when available, including zero for no expiry. The item's custom expiry and saved sale date serve as backups in that order. Usage and quota still come from the custom header when present, or from the upstream header otherwise (`src/subscription.ts:33`).
5. **Verification HTML**: a matching `?key=<HAPP_ENCRYPTION_KEY_ID>` is mandatory for browsers and all non-Happ UAs. The animal-pick CAPTCHA challenge page (cat/dog/bird, random target) contains **no card/VPN markup** — `showDetail` only injects the server-rendered `cardHtml` from the verify response after success; QRCode.js is loaded on demand. Correct pick POSTs to `/book/:link/verify?key=<id>`, stores pass in `sessionStorage`. Missing or incorrect keys return 404.

#### `POST /book/:link/verify` (`src/index.ts:556-629`)
Body: `{answer:"cat|dog|bird", expected?:same}`. Validates answer ∈ set and matches expected (`src/index.ts:562-564`); re-applies HWID/OS locks returning `403 {"error":"Device Not Allowed[...]}"` (`src/index.ts:571-584`); resolves quota/expiry exactly like the client branch. Success:
```json
{ "success": true, "safeName":"alice", "subUrl":"https://<host>/book/<link>?key=<id>", "happSubUrl":"https://<host>/book/<link>?key=<id>",
  "totalGB":"100.00 GB","remainingGB":"87.50 GB","expireDate":"2026-04-01",
  "remaining":..., "subUserInfo":"upload=..; download=..; total=..; expire=..",
  "profileTitle":"alice",
  "cardHtml":"<div>…server-rendered detail card…" }
```
`cardHtml` (built by `buildDetailCardHtml` in `src/index.ts`) carries the full detail card — name, total/remaining, expiry, QR container, and Happ import link. Both the Happ import and QR use the current keyed `subUrl`. It is delivered **only** by this endpoint after verification; the pre-verification challenge page source contains no VPN/card markup (view-source stealth).
`expireDate` is a Yangon date, `Never` for an explicit upstream zero, or `Unavailable` when all expiry sources are missing.

Errors: `400 {"error":"Invalid answer"|"Wrong choice, try again"}`, `404 {"error":"Subscription not found"}`, `500 {"error":"..."}`. Origin for `subUrl` resolves via `publicOrigin`: `x-forwarded-host` → browser `Referer` origin → request origin (`src/index.ts`).

#### `GET /sub/:link` — legacy alias (`src/index.ts:632-669`)
- VPN client UA: served identically to the `/book` client branch (headers + base64/JSON text).
- Any other UA: `302` redirect to `/book/:link`.

#### `POST /sub/:link/verify` (`src/index.ts:670-672`)
`307` redirect to `/book/:link/verify`.

Status codes summary for these routes: `404 Subscription not found`, `403` HWID/OS lock (HTML or plain depending on UA), `200` otherwise. No auth — access control is UUID obscurity (+ optional HWID/OS locks).

cURL contrasts:
```bash
# Browser preview (returns CAPTCHA HTML)
curl -H 'User-Agent: Mozilla/5.0' http://localhost:8787/book/<uuid>

# Client subscription fetch (returns base64-with-comments or raw JSON)
curl -H 'User-Agent: v2rayng/1.8' http://localhost:8787/book/<uuid>
curl -H 'User-Agent: v2rayng/1.8' -H 'x-hwid: abc123' http://localhost:8787/sub/<uuid>

# Happ encrypted fetch (HAPP_ENCRYPTION_KEY_ID must be key01–key10)
curl -D - -H 'User-Agent: Happ' 'http://localhost:8787/book/<uuid>?key=<id>'
```

---

## 3. Error Shapes

- Global gate (workers.dev host): `404 text/plain "404 Not Found"` (`src/index.ts:28`).
- Auth guard: `401 {"error":"Unauthorized"}` (`src/auth.ts:12`).
- Login invalid: `401 {"error":"Invalid credentials"}` (`src/auth.ts:47`); missing body: `400 {"error":"Invalid input"}` (`src/auth.ts:28`).
- Region PUT unknown id: `404 {"error":"Region not found"}` (`src/api.ts:27`).
- Item expire unknown id: `404 {"error":"Item not found"}` (`src/api.ts:198`).
- generate-keys: `400 {"error":"<reason>"}` (`src/api.ts:94-138`).
- Sub not found: `404 text/plain "Subscription not found"` (`src/index.ts:403,637`).
- Sub locked HWID: `403` plain `'403 Forbidden: HWID mismatch.'` or HTML `Device Not Allowed` (`src/index.ts:410-412`).
- Sub locked OS: `403` plain `'403 Forbidden: Device signature mismatch.'` or HTML `strictly locked to <os>` (`src/index.ts:424-427`).

Success JSONs from admin APIs always include `{"success":true}` plus `id` / `generated_sub_link` / `regenerated` where applicable.

---

## 4. Invariants & Tips for Test Agents

- `items.id` is **not** UUID (`SG1` style) — do not assert UUID shape for items; do assert it for `sales.id`, `sales.generated_sub_link`, and `regions.id`.
- Item ids collide after deletions (COUNT-based) — deleting `SG3` makes next insert reuse `SG3`.
- `hide_servers` JSON boolean inbound, `INTEGER 0|1` stored — test `?1:0` normalization (`src/api.ts:244`).
- No pagination anywhere: list endpoints return all rows; filtering is client-side (`filterItems`/`filterSales` in `src/admin.ts`).
- `custom_header` regex-parsed as `(upload|download|total|expire)=(\d+)` — keep the `key=value; ` semi-colon-space pattern (`calculateCustomHeader` in `src/admin.ts`).
- Region rename rewrites `items.region` rows; region template change rewrites `items.v2ray_key` rows — both mutate many items atomically-per-row (no transaction).
- DELETEs never cascade: deleting a region keeps its items; deleting an item keeps orphaned sales (their `/book/:link` then 404s at JOIN).
- Admin fetch URLs are hardcoded absolute paths (`/api/admin/...`, `/api/login|logout`) — changing mounts in `src/index.ts:301-302` breaks every `fetch` in `src/admin.ts`.
- Toast UX contract (`src/ui.ts:26`): `window.showToast(msg, 'success'|'error'|'info'|'warning')`; deletes open the centered `showConfirm` modal first, then toast success/error (`src/admin.ts:602,619,734`).
