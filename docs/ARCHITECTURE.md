# ARCHITECTURE.md — H2 Xray System Architecture

> For architect / review AI agents. Cites `file:line` for every claim so audits are reproducible.

## 1. Stack & Runtime

- **Runtime:** Cloudflare Workers (V8 isolates, edge). Declared `name: h2-xray`, `main: src/index.ts`, `compatibility_date: 2026-02-26` (`wrangler.jsonc:3-5`). No `nodejs_compat` flag (`wrangler.jsonc:6` commented).
- **Framework:** Hono `^4.12.2` (`package.json:10`) — `new Hono<{Bindings:Env}>()` pattern with sub-router `app.route()` mounts.
- **DB:** Cloudflare D1 SQLite `v2ray-db` (`database_id: 35f75b7e-025f-4929-b41d-c6263c297fbe`, `binding: DB`, `migrations_dir: migrations`) (`wrangler.jsonc:24-29`). Local using `wrangler dev --local` → D1 sqlite in `.wrangler/state/v3/d1`.
- **No build step for CSS/JS:** Tailwind via `https://cdn.tailwindcss.com` (`src/ui.ts:8`), admin SPA is inline template literal (`src/admin.ts:41`), no bundler.
- **TS:** `target: ESNext, module: ESNext, bundler, strict true, jsx: react-jsx importSource hono/jsx` (`tsconfig.json:1-15`) — Hono JSX available though current templates use plain HTML strings.
- **Single env interface:** `Env { DB: D1Database }` (`src/db.ts:1`). Used as generic `Hono<{Bindings:Env}>` in `src/index.ts:8`, `src/api.ts:5`, `src/auth.ts:5`. Extend here + `wrangler.jsonc` when adding KV/R2/AI bindings.

```
┌──────────────┐   Hono routes     ┌──────────────┐   D1 queries
│  Cloudflare  │ ─────────────────▶│  Worker app  │ ───────────────▶│  v2ray-db  │
│  Edge (all   │   src/index.ts:10 │  src/*.ts    │  prepare/bind  │  SQLite    │
│  requests)   │   + sub routers   │              │  all/ first/run│  7 tables  │
└──────────────┘                   └──────────────┘                 └──────────────┘
         │                                │
         │ static layout (src/ui.ts:1)     │ toast (src/ui.ts:26)
         └────────── HTML response ────────┘
```

## 2. Data Model & Invariants

### 2.1 Tables (canonical `schema.sql:1`)
Visualized:

```
types ─┐
regions ├─► (lookup for items.type/region dropdowns, no FK enforce)
volumes ─┘         clean_ips ─► VLESS multiplex source
                   ┌──────────┐
           ┌──────►│  items   │ id=`TYPE+REGION+N` (deterministic)
           │       │  (keys)  │── custom_header / sub_link / os_limit
           │       └────┬─────┘
           │            │ 1:N (FK via item_id, not enforced)
           │       ┌────▼─────┐
           │       │  sales   │ id=UUID, generated_sub_link=UUID UNIQUE
           │       │(customers)│── hwid/announce*/profile_lock/hide_servers
           │       └────┬─────┘
           │            │ 1:1 (URL ext → sub)
           │       GET /sub/:link
           │       (validates locks, headers, encodes key)
           │
      admins (username PK, password_hash SHA-256)
```

- **Deterministic Item ID:** `${sanitizedType}${sanitizedRegion}${COUNT+1}` (`src/api.ts:67-74`). Sanitized by removing non-`[A-Z0-9]` uppercasing. Sequence is scoped by `(type,region)` count, not global auto-increment. Risk: concurrent POST races duplicate ID; no DB constraint prevents it beyond PK; acceptable at low admin concurrency.
- **Unique sub link:** `crypto.randomUUID()` (`src/api.ts:120`), UNIQUE column (`schema.sql:38`). Unpredictability = access-control-by-obscurity; no token invalidation beyond deleting sale row.
- ** حج� FK not enforced:** SQLite foreign keys not declared; D1 pragma off. Deleting item (`src/api.ts:98`) orphans sales; left-joins in `GET /items`/`GET /sales` gracefully return `null` item fields or `sale_id` null.
- **7 DROP+CREATE in schema.sql** (`schema.sql:1,7,13,19,31,46,52`) — meant for fresh seed, destructive if applied on live DB; migrations dir should be used for alters.

## 3. Request Lifecycle

### 3.1 Public landing `GET /` (`src/index.ts:10` + `src/tourism.ts:1`)
```
edge → app.get('/') → attractions[] + renderStars/formatReviews [tourism.ts:5,94,115]
       → cardsHtml + chipsHtml + hero/grid/sidebar/footer → layout('The Best Places to Visit in Myanmar | Myanmar Travel Guide', html) [src/ui.ts:1] → 200 html
```
Zero DB, zero auth, static vis/chips, English-only, unsplash images `images.unsplash.com/photo-...?w=800`. Detail in `docs/TOURISM_UI.md`. Must NOT contain VPN pricing, burmese, Telegram.

### 3.2 Auth flows
```
POST /api/login [src/auth.ts:25]
  JSON body → hashPassword [src/db.ts:5] → SELECT admins [src/auth.ts:33]
  hit  → setCookie auth_session=valid_admin [src/auth.ts:38] → 200
  miss → 401

POST /api/logout [src/auth.ts:51] → deleteCookie → 200

GET /admin [src/index.ts:120] → adminUiMiddleware [src/auth.ts:16] → getCookie → 302 /login | layout adminHtml
all /api/admin/* [src/api.ts:7] → authMiddleware [src/auth.ts:7] → 401 | dispatch
```

Cookie: `httpOnly, secure, sameSite Strict, maxAge 604800, path /` (`src/auth.ts:38-43`).

### 3.3 Admin SPA boot (`src/admin.ts:41` template)
```
GET /admin → layout(_, adminHtmlHTML, adminJS) → fetch /api/admin/{types,regions,volumes,clean-ips} in parallel [src/admin.ts:665] → hydrate all selects + lists
          → fetch /api/admin/items [src/admin.ts:262] → currentItems cache → render
showTab('sales') → fetch /api/admin/sales [src/admin.ts:338] → currentSales cache
```
All subsequent CRUD are `fetch('/api/admin/...', {method:POSTPUTDELETE})` with `application/json` and rely on browser sending `auth_session` cookie automatically. Frontend filtering is client-only (`filterItems/sales`).

### 3.4 Subscription delivery `GET /sub/:link` (`src/index.ts:122`) — most critical path
Sequenced phases with early exits:

```mermaid
flowchart TD
  A[GET /sub/:link] --> B{DB JOIN sales+items<br>WHERE generated_sub_link}
  B -- miss --> 404[404 not found src/index.ts:145]
  B -- hit --> C[set Announce/AnnounceURL/ProfileLock/HideServers src/index.ts:149]
  C --> D{Detect UA<br>isBrowser? src/index.ts:154}
  D --> E{HWID lock? src/index.ts:159<br>x-hwid != sales.hwid?}
  E -- locked --> F{isBrowser?}
  F -- yes --> 403H1[403 HTML locked]
  F -- no --> 403T1[403 text HWID mismatch]
  E -- pass --> G{OS lock? src/index.ts:178<br>ua token mismatch}
  G -- locked --> H{isBrowser?}
  H -- yes --> 403H2[403 HTML locked to OS]
  H -- no --> 403T2[403 text OS mismatch]
  G -- pass --> I{Resolve Subscription-Userinfo src/index.ts:204}
  I -- custom_header --> J1[use custom_header]
  I -- subscription_link --> J2[fetch subscription_link<br>User-Agent:v2ray src/index.ts:213]
  J2 -- header found --> J3[use fetched]
  I -- both empty --> J4[empty]
  J1/J3/J4 --> K[embed # Subscription-Userinfo comment]
  K --> L[embed # Profile-Title / # Profile-Update-Interval comments]
  L --> M{isBrowser?}
  M -- yes --> N[parse upload/download/total/expire<br>formatGB+remaining src/index.ts:237<br>layout QR card src/index.ts:261]
  M -- no --> O{JSON.parse v2ray_key src/index.ts:317}
  O -- valid --> P[subscription body]
  O -- fail --> Q[base64 subscription body]
  P/Q --> R[AES-128-GCM body + encrypt-tag]
```

- The outbound `fetch(subscription_link)` is an **egress call from the worker** to arbitrary admin-supplied URL. No timeout set (`fetch` default). Failures silently ignored (`catch e` → `console.error`) (`src/index.ts:222`). No SSRF guard.
- Browser branch end-to-end example: `curl -H 'User-Agent: Mozilla/5.0' /sub/<uuid>` → `302` to `/book/<uuid>` animal challenge; the page source contains no card/VPN markup. Solving the challenge POSTs `/book/<uuid>/verify` → JSON incl. server-rendered `cardHtml` (QR + import links), injected client-side with qrcodejs loaded on demand. No custom response headers (ISP stealth) — subscription metadata rides in base64 body comments only.
- Client branch: a Happ UA with matching `?key=<HAPP_ENCRYPTION_KEY_ID>` receives AES-128-GCM Base64 ciphertext and `encrypt-tag`; every other valid keyed UA receives verification HTML and the detail-card UI, never subscription content. Happ without a valid key receives `404 Not Found`. The AES key is one of Happ's public built-in keys (`key01`–`key10`) selected by `HAPP_ENCRYPTION_KEY_ID`; custom keys cannot work.

## 4. Security Model

| Concern | Mechanism | File | Gap / Recommendation for agents |
|---------|-----------|------|---------------------------------|
| Admin auth | SHA-256 hex compare + static cookie `valid_admin` (no session ID, no rotation) | `src/auth.ts:8,33,38` `src/db.ts:5` | Cookie value is constant — any XSS or log leak = admin compromise; consider per-session random UUID stored D1/KV. |
| CSRF | `SameSite:Strict` cookie only (`src/auth.ts:41`) | `src/auth.ts:41` | No CSRF token; Strict helps but POST still same-site. Add token on forms if exposing state-changing GETs. |
| Password storage | SHA-256 no salt | `src/db.ts:5` | Brute-forceable; switch to `bcrypt` or `scrypt` at cost of `hashPassword` change + seed migration. |
| Sub URL secrecy | UUID in `generated_sub_link` (`src/api.ts:120`) | `schema.sql:38` UNIQUE | Security by obscurity; possession of UUID = access; advise rotation by deleting sale row. No expiry check beyond `custom_header expire` rendering. |
| HWID lock | Must send `x-hwid` header matching `sales.hwid` (`src/index.ts:160`) | `src/api.ts:118` | HWID stored plaintext; client can spoof if extracted; still useful as soft lock. |
| OS lock | UA token check (`src/index.ts:182-186`) | `src/api.ts:79` | Trivial to spoof UA; deterrent only. Add logic for missing `os_limit` = allowed (`src/index.ts:178` guard handles empty → skip). |
| Egress SSRF | `fetchUpstream` (`src/db.ts`): `fetch(subscription_link)` direct, then retry via the front proxy's secret-gated `/upstream-relay` (`proxy/deno/main.ts`, `proxy/vercel/api/proxy.ts`) when the panel blocks Cloudflare egress (403). | `src/api.ts`, `src/index.ts` | Admin-provided URL only (authenticated input). Relay is gated by `x-proxy-secret` checked at the proxy and restricted to `https://`. Add allowlist if abuse observed. |
| Workers secrets | `PROXY_SECRET` and `HAPP_ENCRYPTION_KEY_ID` are runtime Worker secrets | `src/db.ts` | `HAPP_ENCRYPTION_KEY_ID` selects one of Happ's built-in public keys (`key01`–`key10`); there is no custom AES key option. |

## 5. Frontend Architecture

- **Shell:** `layout(title, content, script)` (`src/ui.ts:1`) — all pages share it. Inline style for `glass`, `btn`, table. Global `showToast` (`src/ui.ts:26`) uses Tailwind colors `emerald-500`/`red-500`, transform transitions `translate-y`, 3s timeout. Container `toast-container` on top-right (`src/ui.ts:23`).
- **Admin as inline template literal:** `adminHtml` (`src/admin.ts:41`) ~865 lines of HTML+JS string injected into `layout`. Editing rule: change the outer template, not separate `.js` files — injection point is `${script ? `<script>${script}</script>` : ''}` (`src/ui.ts:49`). Inline listeners (`onkeyup`, `onclick`, `onsubmit`) dominate, plus `addEventListener` for `loginForm`, `itemForm`, `saleForm`, `i-key` input.
- **State held in closures:** `currentItems`, `currentSales`, `editingItemId`, `editingSaleId`, `originalVlessString` are module-scoped within injected `script` — not persisted.
- **No router on frontend:** `showTab()` toggles three `div.hidden` sections; no URL history; reload resets to `items` tab + `loadCategories()`+`loadItems()` (`src/admin.ts:905`).

## 6. Deployment & Observability

- **Dev:** `wrangler dev` (`package.json:5`) → local Workers + D1; `wrangler types` regenerates `worker-configuration.d.ts` (`package.json:7`). Top-level `dev vars` not used; `.dev.vars` not checked in per `.gitignore`.
- **Deploy:** `wrangler deploy --minify` (`package.json:6`) → to name `h2-xray` on Cloudflare edge. Confirm `d1_databases.database_id` matches production (`35f75b7e-025f-4929-b41d-c6263c297fbe`). Apply `schema.sql` via `wrangler d1 execute v2ray-db --file=./schema.sql`.
- **Observability:** commented `observability` block (`wrangler.jsonc:32-38`). No logging harness beyond `console.error` in sub fetch (`src/index.ts:223`). Add `Tail` or `wrangler tail` for `/sub/:link` errors.

## 7. Extension Points for Agents

| Goal | Where to cut | Example |
|------|-------------|---------|
| New lookup table (e.g., `servers`) | `schema.sql:1` add table + `src/api.ts:11` `addCategoryRoutes('/servers','servers')` + `src/admin.ts:95` new category card + `src/admin.ts:664` fetch. | `types/regions/volumes` pattern fully generic. |
| Add Items column (e.g., `price`) | `schema.sql:19` column + `src/api.ts:62,85` destructure+SQL + `src/index.ts:124` SELECT if needed at `/sub` + `src/admin.ts:144` modal input + `src/admin.ts:403` edit parse + `src/admin.ts:536` submit payload. | Keep boolean→int rule if needed. |
| Add Sales header passthrough | `schema.sql:31` new column + `src/api.ts:116,131` payload/SLQ + `src/admin.ts:200` form field + `src/index.ts:149` `c.header(...)` passthrough. | Follow `announce` pattern. |
| Rate-limit `/sub/:link` | `src/index.ts:122` handler start — add KV hit counter `if(count>limit) 429`. | Need `KV` binding in `wrangler.jsonc:12` + `Env`. |
| Migrate hashing to bcrypt | `src/db.ts:5` swap body to use `bcryptjs`, reseed `admins.password_hash`, keep old validation fallback. | Requires npm dep + WASM. |
| Edit tourism facade | `src/tourism.ts:5` attractions array + `src/index.ts:10` header/hero/cards/sidebar/footer | Do NOT add admin link on `/`; keep login hidden separate |
| Make pricing/tourism DB-driven | Move `attractions` from `src/tourism.ts` to D1 `attractions` table then `SELECT` in `src/index.ts:10` before `layout()` | Keep unsplash URL pattern |
| PDF/invoice export for Sale | Add route `apiApp.get('/sales/:id/invoice')`, produce HTML via `layout()`, link from `src/admin.ts:342` sales row. | No extra deps needed. |

## 8. Verification & Pitfalls Checklists

**Smoke checks AI agents must run before PR (update if you extend):**
- [ ] `npm run cf-typegen` OK when touching `wrangler.jsonc:24` or `src/db.ts:1`
- [ ] `npx wrangler dev --local --port 8787` → `GET /` contains `The Best Places to Visit in Myanmar` + `MyanmarGuide` + 12 cards (`src/tourism.ts:5`) and no `Premium VPN` / `MMK` / Burmese script
- [ ] `POST /api/login` → `Set-Cookie: auth_session`
- [ ] `GET /api/admin/items` without cookie → 401 (`src/auth.ts:11`), with cookie → 200 array
- [ ] `POST /api/admin/items` → `id` shape `TYPE + REGION + N`, invisible to plain search if deterministic suffix wrong
- [ ] `POST /api/admin/sales` → `generated_sub_link` UUID; `GET /sub/:link` browser → HTML+QR, `v2ray` UA → base64 (or raw JSON)
- [ ] HWID lock mismatch → 403 HTML vs text branching (`src/index.ts:173` UA check)
- [ ] OS lock with `os_limit` set and spoof UA → 403 with `locked to ...` (`src/index.ts:196`)
- [ ] Clean-IP VLESS: create VLESS URI, pick 2 Clean IPs, save, re-edit verifies checkboxes re-checked (`src/admin.ts:484-500`)

**Common pitfalls:**
- Interpolating table name from user input (never — `addCategoryRoutes` already limits to hardcoded 3 plus `clean-ips` with validation).
- Forgetting `hide_servers` boolean→int `?1:0` on both POST+PUT (`src/api.ts:125,138`).
- Breaking inline JS by splitting `admin.ts` to separate `.js` files (breaks `layout(..., script)` injection `src/ui.ts:49`).
- Returning JSON from `/sub/:link` instead of `c.text(btoa(...))` for clients (`src/index.ts:322`).
- Missing vendor tag: change of cookie name `auth_session` must patch all 4 spots `src/auth.ts:8,17,38,52` + frontend `logout` count if added.
