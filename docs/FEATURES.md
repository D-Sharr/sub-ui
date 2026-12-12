# FEATURES.md — H2 Xray Feature Catalog

> For AI agents: every feature below is mapped to `file:line` so you can locate and modify it deterministically.

## 1. Public Landing Page — Tourism Facade (TripAdvisor Clone)

**Route:** `GET /` — `src/index.ts:10` + data `src/tourism.ts:1` — static, English-only, no DB, no VPN pricing.

- **What:** Mimics `https://www.tripadvisor.com/Attractions-g294190-Activities-Myanmar.html` — title “The Best Places to Visit in Myanmar”, hero image (Bagan sunrise `images.unsplash.com/photo-1527631746610`), 12 attraction cards, static filter chips, map/sidebar widgets, footer. Built deliberately to hide VPN panel (admin stays at `/login`, no link from facade).
- **UX details:** Sticky white header `h-[56px]` with logo `MyanmarGuide` + nav `Hotels / Things to Do (active) / Restaurants / Flights` + search + `Sign in`; breadcrumb `Asia › Myanmar › Attractions`; hero `h-[280px] md:h-[360px]` with gradient overlay + badge + “24 traveler photos”; filters `overflow-x-auto` pills `All` active `#00AA6C`; cards grid `lg:[1fr_340px]` with left `md:grid-cols-2` 12 cards (`src/tourism.ts:5`) each badge `Top attraction` rank circle, image `w=800&q=80 lazy no-referrer`, rating `renderStars()` (`src/tourism.ts:94`) + `formatReviews()` (`src/tourism.ts:115`), “See tours” `#00AA6C` + “Learn more” border; sidebar `340px` map card + at-a-glance + plan trip + green testimonial; footer `bg-[#FAF1E4]`.
- **Shell:** `layout()` (`src/ui.ts:1`) Tailwind CDN (`src/ui.ts:8`) + Inter font + global `showToast` (`src/ui.ts:26`); tourism injects scoped `<style>` for `.line-clamp-3` inside `layout()` call, does not modify `src/ui.ts`.
- **Acceptance:** `curl http://localhost:8787/` contains `The Best Places to Visit in Myanmar`, `MyanmarGuide`, `Top attractions`, 12 `Top attraction` badges, `See tours`, zero `Premium VPN`, zero `MMK`, zero burmese, zero `H2 Tunnel`; hero image id `1527631746610`. `GET /login` still serves plain admin login (`src/admin.ts:3`).
- **Agent note:** To add attraction, append to `attractions[]` (`src/tourism.ts:5`) with unsplash `images.unsplash.com/photo-…?w=800`; auto-renders. For chip filtering, add JS but spec keeps chips static visual. See `docs/TOURISM_UI.md` for full spec.

## 2. Admin Authentication

**Files:** `src/auth.ts:1-54`, `src/admin.ts:3-39`, `src/db.ts:5`

- **Login page:** `GET /login` → `loginHtml` (`src/index.ts:119`). Form `id=loginForm` posts to `POST /api/login` (`src/auth.ts:25`). On success redirects to `/admin` (`src/admin.ts:32`), on 401 shows `Invalid credentials` (`src/admin.ts:35`).
- **Cookie:** `auth_session=valid_admin`, `httpOnly:true, secure:true, sameSite:Strict, maxAge:604800, path:/` (`src/auth.ts:38-43`). Read via `getCookie(c,'auth_session')` (`src/auth.ts:8`).
- **Hashing:** `hashPassword()` SHA-256 hex digest (`src/db.ts:5-10`). Compared against `admins.password_hash` (`src/auth.ts:33`).
- **Middleware:**
  - `authMiddleware` (`src/auth.ts:7`) guards `apiApp` (`src/api.ts:7`) → 401 JSON.
  - `adminUiMiddleware` (`src/auth.ts:16`) guards `GET /admin` (`src/index.ts:120`) → 302 to `/login`.
- **Logout:** `POST /api/logout` deletes cookie (`src/auth.ts:51`) + frontend `logout()` (`src/admin.ts:247`).
- **Acceptance:**
  ```bash
  curl -X POST http://localhost:8787/api/login -H 'content-type: application/json' -d '{"username":"admin","password":"pw"}' -c cookies.txt
  curl -b cookies.txt http://localhost:8787/api/admin/items # 200 if cookie valid
  curl http://localhost:8787/api/admin/items # 401 without cookie
  ```

## 3. Admin Dashboard (SPA)

**File:** `src/admin.ts:41-907` — entire admin UI is a single `adminHtml` template string injected via `layout()` (`src/ui.ts:49`).

### 3.1 Navigation
- **Tabs:** `showTab(tab)` (`src/admin.ts:235`) toggles `view-items` / `view-sales` / `view-categories` visibility and styles active tab `bg-blue-50 text-blue-700` vs `hover:bg-slate-50`. `nav` bar with title `V2Ray Panel V2` + Logout (`src/admin.ts:42-51`). Left sidebar `glass` with 3 buttons (`src/admin.ts:54-60`), right main `md:w-3/4` (`src/admin.ts:62`).
- **Init:** `loadCategories(); loadItems();` auto-run (`src/admin.ts:905`). Tab switch lazy-loads its section.

### 3.2 Items (Keys) — `src/admin.ts:63-77`
- **List:** `loadItems()` (`src/admin.ts:262`) → `GET /api/admin/items` (joined with `sale_id` to know if sold). Columns: ID (truncated 8 chars), Type, Region, Volume, Actions (Sell/Sold + Edit + Delete). Rendered to `#itemsList` (`src/admin.ts:74`).
- **Search:** `filterItems()` (`src/admin.ts:286`) client-side filter `id.includes(term)` via `#itemSearch` (`src/admin.ts:67`).
- **Create:** `openItemModal()` (`src/admin.ts:392`) resets form, hides custom-header & clean-ip sections, shows `#itemModal`. Submit handler (`src/admin.ts:536`) posts to `POST /api/admin/items`.
- **Edit:** `editItem(id)` (`src/admin.ts:403`) populates dropdowns, parses `custom_header` back into GB/date fields (`src/admin.ts:420-435`), detects VLESS URI/JSON vs JSON-list and primes clean-IP checkboxes (`src/admin.ts:440-502`). Sends `PUT /api/admin/items/:id`.
- **Delete:** `deleteItem()` (`src/admin.ts:650`) → `DELETE /api/admin/items/:id`.
- **Sell shortcut:** `sellItem(id)` (`src/admin.ts:309`) switches to sales tab and pre-selects item. Sold item renders `Sold` button calling `editItemSale()` (`src/admin.ts:315`).

### 3.3 Sales Management — `src/admin.ts:79-93`
- **List:** `loadSales()` (`src/admin.ts:338`) → `GET /api/admin/sales` (joined with item metadata). The expiry column refreshes from each linked item on reload. Columns: Customer, Item ID badge, Start, Expire, Sub Link (read-only input + Copy button using `showToast`), Actions Edit/Delete. `#salesList` (`src/admin.ts:90`).
- **Search:** `filterSales()` (`src/admin.ts:362`) filters on `customer_name` OR `generated_sub_link`.
- **Create/Edit:** `openSaleModal()` (`src/admin.ts:574`) / `editSale(id)` (`src/admin.ts:582`) — `editSale` clears filter-dropdowns to ensure bound item is visible (`src/admin.ts:589-591`). Form fields (`src/admin.ts:201-233`): `s-customer` (required), `s-filter-type`/`s-filter-region` (filters `currentItems` client-side), `s-item` (required, dynamic options `updateSaleItemSelect()` `src/admin.ts:321`), `s-start` (required date), `s-expire` (optional backup expiry date), advanced: `s-hwid` (HWID lock), `s-announce`/`s-announce-url`, `s-profile-lock`, `s-hide-servers` checkbox. Submit posts `POST /api/admin/sales` or `PUT /api/admin/sales/:id` (`src/admin.ts:610-647`).
- **Board:** Sub link shown as `origin/sub/UUID` input with copy-toast.

### 3.4 Categories — `src/admin.ts:95-140`
- **Grid 4 columns:** Types, Regions, Volumes, Clean IPs. Each a card with add form + `ul` list. Data loaded via `loadCategories()` (`src/admin.ts:664`) parallel fetching 4 endpoints, renders list items and delete buttons. Also hydrates dropdowns for Item modal (`#i-type`/`#i-region`/`#i-volume`) and Sale filter selects (`#s-filter-type`/`#s-filter-region`), and Clean-IP checkbox grid `#clean-ips-container` for VLESS multiplexing.
- **Types CRUD:** `POST /api/admin/types` with `{name}` + `DELETE /api/admin/types/:id` via generic `addCategoryRoutes()` (`src/api.ts:11-27` backed by tables `types`, `regions`, `volumes`). UI `addCategory()` (`src/admin.ts:733`).
- **Volumes / Regions:** same generic route with separate table.
- **Clean IPs CRUD:** bespoke `GET/POST/DELETE /api/admin/clean-ips` (`src/api.ts:34-48`) using columns `ip` + `region`. UI `addCleanIp()` (`src/admin.ts:714`) takes IP + region label. Rendered with emerald theme (`src/admin.ts:686-692`) and reuse as picker checkboxes (`src/admin.ts:697-702`).

## 4. VLESS Clean-IP Multiplexing

**Why:** Duplicate a single VLESS URI/JSON into N clones each with a different Clean IP for anti-blocking.

- **Detection:** On `i-key` input (`src/admin.ts:758`), classifies value as single VLESS URI (`vless://` single line), single VLESS JSON (JSON with `protocol==='vless'` etc), multi-URI list, or multi-JSON list. Sets `originalVlessString` (`src/admin.ts:757`) and shows `#clean-ips-section` (`src/admin.ts:187`).
- **Picker:** Grid of checkboxes `.clean-ip-checkbox` from `clean_ips` table (`src/admin.ts:697`); onchange calls `processVlessKeys()` (`src/admin.ts:805`).
- **Processing JSON branch** (`src/admin.ts:826`): clones JSON, sets `remarks/ps/name/title` to `RegionN`, patches `server/address/add/outbounds[0].settings.vnext[0].address` to clean IP, pushes original as last item (`Region{N+1}`).
- **Processing URI branch** (`src/admin.ts:871`): clones via `new URL()`, sets `hostname=ip`, `hash=#RegionN`, pushes original re-hashed as last.
- **Output:** newline-joined multi-line `v2ray_key` saved to DB. Decoding on edit reconstructs savedIps (`src/admin.ts:484/498`) to recheck matching boxes.

## 5. Custom Subscription Header Builder

**UI:** Collapsible `+ Add Custom Header (Calculated)` (`src/admin.ts:170`) toggling `#custom-header-section` (`src/admin.ts:173`) with inputs `ch-upload`/`ch-download`/`ch-total` (GB) + `ch-expire` (date) (`src/admin.ts:175-178`). Read-only `i-custom-header` (`src/admin.ts:180`).

- **Logic:** `calculateCustomHeader()` (`src/admin.ts:508`) converts GB → bytes via `*1073741824` floor, date → unix seconds, emits `upload=X; download=Y; total=Z; expire=T` into `#i-custom-header`. Bound to input events (`src/admin.ts:531`). When editing (`src/admin.ts:420-433`), reverse-parses stored header with regex `/upload=(\d+)/` etc. Expands section automatically if header present.
- **Precedence in delivery:** Usage and quota use the custom header when present, then the upstream header. Expiry uses the live upstream timestamp, then the custom expiry, then the sale backup (`src/subscription.ts:33`).

## 6. Subscription Delivery (`GET /sub/:link`)

**File:** `src/index.ts:122-326` — most complex route, 6 phases:

1. **Lookup** (`src/index.ts:124`): JOIN `sales JOIN items WHERE generated_sub_link=?`. 404 if missing.
2. **Announce metadata** (`src/index.ts:149`): `Announce`, `Announce-URL`, `Profile-Lock`, `Hide-Servers` from `sales`, embedded as `#` body comments (no HTTP response headers — ISP stealth).
3. **UA sniff** (`src/index.ts:154-156`): `isBrowser` true if `Mozilla|AppleWebKit|Chrome|Safari`.
4. **HWID lock** (`src/index.ts:159-174`): if `sales.hwid` non-empty and `x-hwid` header != stored, 403 with HTML or plain-text depending on UA.
5. **OS lock** (`src/index.ts:178-202`): `items.os_limit` (Android/iOS/Windows/Mac) checked against lowercased UA tokens `android|iphone|applewebkit|windows|macintosh`. 403 on mismatch. Labels rendered into lockedHtml.
6. **Subscription-Userinfo** (`src/subscription.ts:33`): Fetch the current upstream header server-side. Resolve expiry and usage independently using the precedence above.
7. **Profile metadata** (`src/index.ts:231-235`): `Profile-Title = sanitizedCustomerName`, `Profile-Update-Interval: 8` — embedded as `#` body comments. Sanitized `[^a-zA-Z0-9_\- ]` (`src/index.ts:232`).
8. **Body** (`src/index.ts:237-326`):
   - If browser: animal-pick challenge page only — the HTML source contains **no card/VPN markup** (stealth). After `POST /book/:link/verify` succeeds, the server-rendered card HTML (`cardHtml`, built by `buildDetailCardHtml` in `src/index.ts`) is injected into `#detailBox`; QRCode.js is loaded on demand; the card shows Total/Remaining/Expiration, a QR code, and a Happ import link.
   - If client: only Happ with a configured `?key=<id>` receives AES-128-GCM content with the Base64 GCM tag in `encrypt-tag`; all other VPN clients with a valid key receive the verification HTML and detail-card UI, never subscription content. Happ without a valid key receives `404 Not Found`.

**Test matrix:**
| UA header | Expected status/body |
|-----------|----------------------|
| `Mozilla/5.0` (or none) + valid link | `200 text/html` with QR |
| `v2ray` + valid link + JSON key | `200 text/plain` JSON literal |
| `v2ray` + valid link + vmess URI | `200 text/plain` base64 |
| any + missing link | `404 Subscription not found` |
| HWID mismatched browser | `403 text/html Device Not Allowed` |
| HWID mismatched client + `x-hwid` missing | `403 text/plain HWID mismatch` |
| OS mismatched | `403` with `locked to <os>` |

## 7. Shared UI Shell & Toast

**File:** `src/ui.ts:1-52` `layout(title, content, script)`

- HTML5 doc with `Tailwind CDN`, Inter font, inline `<style>` for `glass`, `.btn`, table resets. Injects `content` + `toast-container` (`src/ui.ts:23`) + global `window.showToast(message,type)` (`src/ui.ts:26`) animating emerald/red toast for 3s via CSS transforms. Optional `script` arg appended as `<script>` (`src/ui.ts:49`). All pages use this: `/` (`src/index.ts:11`), `/login` (`src/admin.ts:3`), `/admin` (`src/admin.ts:41`), sub browser view (`src/index.ts:261`), lock pages (`src/index.ts:162-199`).

## 8. Non-Features / Known Limitations

- No pagination, no role/permissions beyond single admin.
- No rate limiting, CSRF explicitly `SameSite=Strict` only.
- Items soft-delete true delete (`src/api.ts:98`). Deleting an item breaks FK-linked sales (FK not enforced).
- `migrations` dir referenced (`wrangler.jsonc:29`) but may be empty; `schema.sql` is truth.
