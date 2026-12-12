# FUNCTIONS.md — H2 Xray Function Reference

> For AI code-gen / refactor agents. Every entry is `file:line` anchored. Read the source line before patching.

## `src/db.ts`

| Symbol | Line | Signature | Purpose | Notes for agents |
|--------|------|-----------|---------|------------------|
| `Env` interface | `src/db.ts:1` | `interface Env { DB: D1Database; PROXY_SECRET?; HAPP_ENCRYPTION_KEY_ID? }` | Cloudflare binding type. Imported as `Hono<{Bindings:Env}>` everywhere. | `HAPP_ENCRYPTION_KEY_ID` must be one of Happ's built-in IDs (`key01`–`key10`); the AES key comes from the app's public built-in table, not a custom secret. |
| `hashPassword` | `src/db.ts:5` | `async (password:string): Promise<string>` | SHA-256 hex digest via `crypto.subtle.digest`. | Keep SHA-256 (not bcrypt) — seeded admins rely on it. Encode via `TextEncoder`, `Uint8Array` → hex `padStart(2,'0')`. |

## `src/auth.ts`

| Symbol | Line | Signature | Purpose | Notes |
|--------|------|-----------|---------|-------|
| `authMiddleware` | `src/auth.ts:7` | `async (c,next)=>401|next()` | Guards `/api/admin/*`. Reads `auth_session` cookie via `getCookie`. | Returns `c.json({error:'Unauthorized'},401)` on fail. Used in `src/api.ts:7` as `apiApp.use('/*', authMiddleware)`. |
| `adminUiMiddleware` | `src/auth.ts:16` | `async (c,next)=>redirect|next()` | Guards `GET /admin`. Same cookie check but `c.redirect('/login')` on fail. | Mounted at `src/index.ts:120` `app.get('/admin', adminUiMiddleware, ...)`. |
| `authApp` | `src/auth.ts:5` | `Hono<{Bindings:Env}>` | Sub-router for `/api/login` + `/api/logout`. Mounted at `src/index.ts:116` `app.route('/api', authApp)`. | Not behind middleware — intentionally public. |
| `POST /login` handler | `src/auth.ts:25` | `async (c)=>json` | Validates `{username,password}` JSON (`400` if missing), hashes via `hashPassword`, `SELECT * FROM admins WHERE username=? AND password_hash=?`. On hit sets cookie `auth_session=valid_admin {httpOnly:true, secure:true, sameSite:'Strict', maxAge:604800, path:'/'}` (`src/auth.ts:38-43`). | Order: `setCookie` then `c.json({success:true})`. Do not swap. `secure:true` breaks http local unless `--local`? Works over wrangler plain http due to Cloudflare flag. |
| `POST /logout` handler | `src/auth.ts:51` | `(c)=>json` | `deleteCookie(c,'auth_session',{path:'/'})` + `{success:true}`. | Called by `src/admin.ts:248` `logout()`. |

## `src/tourism.ts`

| Symbol | Line | Signature | Purpose | Notes |
|--------|------|-----------|---------|-------|
| `Attraction` | `src/tourism.ts:1` | `type {rank,title,location,category,image,rating,reviews,description}` | Static facade data. 12 entries in `attractions[]` (`src/tourism.ts:5`) ordered 1..12 (Bagan #1 `66854` down to Pyin Oo Lwin #12). Images unsplash `images.unsplash.com/photo-...?w=800&q=80`. | No DB. To add place, append object; `GET /` auto-renders. Keep `rating` 0-5 and `reviews` int. |
| `attractions` | `src/tourism.ts:5` | `Attraction[]` | Source of truth for facade cards + hero (hero uses rank 1 image `w=1600`). |  |
| `renderStars` | `src/tourism.ts:94` | `(rating:number)=>string` (5 SVGs) | Green `#00AA6C` full, half via `linearGradient id="half"` 50/50, empty gray `#CBD5E1`. Class `w-3.5 h-3.5 inline`. | Called in `src/index.ts:17` card loop via `${renderStars(a.rating)}`. |
| `formatReviews` | `src/tourism.ts:115` | `(n:number)=>string` | `toLocaleString('en-US')` → `66,854`. | Called as `${formatReviews(a.reviews)}` in cards. |

## `src/ui.ts`

| Symbol | Line | Signature | Purpose | Notes |
|--------|------|-----------|---------|-------|
| `layout` | `src/ui.ts:1` | `(title:string, content:string, script?:string)=>string` | HTML shell factory. Returns full `<!DOCTYPE html>` with Tailwind CDN, Inter font, inline CSS, `content` injection, toast system, optional `script` block. | All routes use it: `/` (`src/index.ts:18` via tourism `layout`), `loginHtml`/`adminHtml` (`src/admin.ts:3,41`), sub browser view (`src/index.ts:261`), HWID/OS lock HTML (`src/index.ts:162,189`). Do not extract to external CSS/JS — Tailwind via CDN is invariant. |
| `showToast` (inside layout) | `src/ui.ts:26` | `window.showToast(message,type='success')` | Toast emitter. Appends `div` to `#toast-container`, color `bg-emerald-500` vs `bg-red-500`, animate in/out, auto-remove after 3s. | Used by `src/admin.ts:291,351,382` clipboard flows. Kept global so inline admin JS can call `window.showToast`. |

## `src/index.ts`

| Symbol | Line | Signature | Purpose | Notes |
|--------|------|-----------|---------|-------|
| `app` | `src/index.ts:8` | `new Hono<{Bindings:Env}>()` | Root worker app. Mounts two sub-routers + 3 pages + sub endpoint. | Default export (`src/index.ts:328`). |
| `GET /` handler | `src/index.ts:10` | `(c)=>c.html(layout(...))` | Tourism facade — “Best Places in Myanmar” static TripAdvisor clone. Builds `chipsHtml` + `cardsHtml` from `attractions.map` with `renderStars`/`formatReviews`, wraps in `layout('The Best Places to Visit in Myanmar | Myanmar Travel Guide', html)` with header/hero/filters/grid/sidebar/footer. No DB. | **Facade only** — no VPN pricing. Keep `src/tourism.ts` as single source of cards. Hero is rank-1 image at `w=1600`. Cards `w=800`. Spec in `docs/TOURISM_UI.md`. |
| `GET /login` | `src/index.ts:119` | `(c)=>c.html(loginHtml)` | Serves `loginHtml` from `src/admin.ts:3`. No middleware — intentionally public but not linked from facade per spec. | Login stays English plain, not tourism-themed. |
| `GET /admin` | `src/index.ts:120` | `(c)=>c.html(adminHtml)` + `adminUiMiddleware` | Admin SPA shell. | Redirects unauthed to `/login`. |
| `GET /sub/:link` | `src/index.ts:122` | `async (c)=>text|html` | Subscription system. 6-phase pipeline (described in FEATURES.md). Complex. | Lines: 124 lookup, 149 custom headers, 154 UA sniff, 159 HWID lock, 178 OS lock, 204 userinfo resolve, 231 profile headers, 237 browser HTML, 315 base64/JSON output. **Highest-risk file — test both UA branches after any edit.** |
| `route mounts` | `src/index.ts:116` | `app.route('/api',authApp)` + `app.route('/api/admin',apiApp)` | Mounting points. | Sub-router path prefixes matter for frontend `fetch` URLs. |

## `src/api.ts`

| Symbol | Line | Signature | Purpose | Notes |
|--------|------|-----------|---------|-------|
| `apiApp` | `src/api.ts:5` | `Hono<{Bindings:Env}>` | Protected admin CRUD API router. Shared middleware `authMiddleware` via `apiApp.use('/*',authMiddleware)` (`src/api.ts:7`). | All routes below require `auth_session=valid_admin`. |
| `addCategoryRoutes` helper | `src/api.ts:11` | `(path,table)=>void` registers GET/POST/DELETE | Generic factory for `types/regions/volumes`. GET `SELECT * FROM ${table} ORDER BY name ASC`, POST `INSERT (id,name)`, DELETE by `id`. | Uses `crypto.randomUUID()` for id (`src/api.ts:18`). `table` is interpolated literal — safe only because call sites are hardcoded. Do not expose to user-input tables. |
| `addCategoryRoutes('/types'…)` etc | `src/api.ts:29-31` | — | Instantiate 3 category resources. | Adds `/types`, `/regions`, `/volumes`. |
| `GET /clean-ips` | `src/api.ts:34` | `async(c)=>json` | `SELECT * FROM clean_ips ORDER BY ip ASC` | Separate because column is `ip` not `name`. |
| `POST /clean-ips` | `src/api.ts:38` | `async(c)=>json` | `INSERT INTO clean_ips (id,ip,region) VALUES (?,?,?)` with randomUUID, `ip` required, `region` optional default `''`. | Used by `src/admin.ts:714` `addCleanIp()`. |
| `DELETE /clean-ips/:id` | `src/api.ts:44` | `async(c)=>json` | `DELETE FROM clean_ips WHERE id=?` |  |
| `GET /items` | `src/api.ts:52` | `async(c)=>json` | `SELECT i.*, s.id as sale_id FROM items LEFT JOIN sales s ON i.id = s.item_id ORDER BY i.id DESC` | `sale_id` indicates sold status in UI. |
| `POST /items` | `src/api.ts:62` | `async(c)=>json` | Deterministic ID: sanitize `type`+`region` uppercased alphanum, `COUNT(*)` where matching `type+region`, id=`${safeType}${safeRegion}${count+1}`, then `INSERT` all 8 columns. | `safeType`/`safeRegion` regex `/[^A-Z0-9]/g` (`src/api.ts:67-68`). `count` alias must match (`src/api.ts:69`). `subscription_link/custom_header/os_limit` default `''` on falsy. |
| `PUT /items/:id` | `src/api.ts:85` | `async(c)=>json` | `UPDATE items SET type=?,region=?,volume=?,v2ray_key=?,subscription_link=?,custom_header=?,os_limit=? WHERE id=?` | Takes all fields from JSON body even if empty. |
| `DELETE /items/:id` | `src/api.ts:98` | `async(c)=>json` | `DELETE FROM items WHERE id=?` |  |
| `GET /sales` | `src/api.ts:106` | `async(c)=>json` | `SELECT s.*, i.type,i.region,i.volume FROM sales LEFT JOIN items ON s.item_id=i.id ORDER BY s.id DESC` | Joined for type/region/volume display in sales list. |
| `POST /sales` | `src/api.ts:116` | `async(c)=>json` | Generates `id=randomUUID`, `generated_sub_link=randomUUID`, `INSERT` 11 columns `(id,customer_name,item_id,start_date,expire_date,generated_sub_link,hwid,announce,announce_url,profile_lock,hide_servers)` with `hide_servers ?1:0`. | Returns `{success:true,id,generated_sub_link}`. |
| `PUT /sales/:id` | `src/api.ts:131` | `async(c)=>json` | `UPDATE sales SET ... WHERE id=?` same fields + `hide_servers` normalization. |  |
| `DELETE /sales/:id` | `src/api.ts:143` | `async(c)=>json` | `DELETE FROM sales WHERE id=?` |  |

## `src/admin.ts` (Inline SPA Javascript — template-string context)

> **Pattern:** Export constants `loginHtml` (`src/admin.ts:3`) and `adminHtml` (`src/admin.ts:41`) are `layout(title, htmlContent, jsString)` calls (`src/ui.ts:1`). JS is the 3rd arg — a template literal containing the SPA app. Edit inline. Bugs surface only at runtime.

### Auth UI

| Symbol | Line | Purpose |
|--------|------|---------|
| `loginHtml` | `src/admin.ts:3` | Login card + `loginForm` submit hook fetching `POST /api/login` then redirecting. |
| `logout()` | `src/admin.ts:247` | `POST /api/logout` then `location.href='/login'`. |

### Navigation & Shared State

| Symbol | Line | Signature / Role |
|--------|------|------------------|
| `showTab(tab)` | `src/admin.ts:235` | `(tab:'items'|'sales'|'categories')=>void` toggles hidden + active class, lazy-loads matching data. |
| `t(d)` | `src/admin.ts:252` | Format helper `parseInt(d)*1000 -> localeDateString`. |
| `currentItems` | `src/admin.ts:259` | Cache of last `GET /api/admin/items`. Used by `filterItems`, `updateSaleItemSelect`, `editItem`. |
| `editingItemId` | `src/admin.ts:260` | Modal state for Item create vs update path (`null` = create). |
| `currentSales` | `src/admin.ts:335` | Cache of last `GET /api/admin/sales`. |
| `editingSaleId` | `src/admin.ts:336` | Modal state for Sale create vs update. |
| `originalVlessString` | `src/admin.ts:757` | Holds base VLESS before Clean-IP multiplexing so `processVlessKeys()` can recompute. Module-scoped. |

### Items SPA Functions

| Function | Line | Contract | Callers |
|----------|------|----------|---------|
| `loadItems()` | `src/admin.ts:262` | Fetches `GET /api/admin/items` → set `currentItems` → render `#itemsList` rows + `updateSaleItemSelect()`. | `showTab`, Init, after create/delete. |
| `filterItems()` | `src/admin.ts:286` | Client filter `currentItems.filter(i=>id.includes(term))` where term lowercased from `#itemSearch`. | `#itemSearch onkeyup`. |
| `sellItem(id)` | `src/admin.ts:309` | Switches to sales tab + `openSaleModal()` + preselects `s-item=id`. | Per-row Sell button. |
| `editItemSale(saleId)` | `src/admin.ts:315` | Switch to sales tab, `await loadSales()`, call `editSale(saleId)`. | Per-row Sold button. |
| `updateSaleItemSelect()` | `src/admin.ts:321` | Filters `currentItems` by `s-filter-type`/`s-filter-region` values, rebuilds `#s-item` options. | `loadItems`, filter `onchange`, `editSale` reset. |
| `openItemModal()` | `src/admin.ts:392` | Reset form, hide collapses, reset checkboxes, `editingItemId=null`, show `#itemModal`. Bound to Add Item button. |  |
| `editItem(id)` | `src/admin.ts:403` | Populates all fields from `currentItems.find`, parses `custom_header` regex into GB/date, detects VLESS flavours, sets up `originalVlessString` + re-checks saved IPs. Title=`Edit Item`. | Per-row Edit. |
| `calculateCustomHeader()` | `src/admin.ts:508` | Reads GB/date inputs, GB→bytes floor, date→unix, emits `upload=;download=;total=;expire=` into `#i-custom-header` or clears. | `input` listeners on `#ch-*` (`src/admin.ts:531`). |
| `itemForm submit` | `src/admin.ts:536` | Gathers 7 fields into payload `type,region,volume,os_limit,subscription_link,custom_header,v2ray_key` → `POST` if new else `PUT` → hide modal → `loadItems()`. | `#itemForm submit`. |
| `deleteItem(id)` | `src/admin.ts:650` | `confirm()` → `DELETE /api/admin/items/:id` → `loadItems()`. |  |

### Sales SPA Functions

| Function | Line | Contract |
|----------|------|----------|
| `loadSales()` | `src/admin.ts:338` | `GET /api/admin/sales` → `currentSales` → render `#salesList` with sublink `origin/sub/UUID` input + copy button. |
| `filterSales()` | `src/admin.ts:362` | Filter `currentSales` on `customer_name` OR `generated_sub_link` inclusion. |
| `openSaleModal()` | `src/admin.ts:574` | Reset, `editingSaleId=null`, title Add, show. Also dynamically bound to original Add button via `setAttribute('onclick','openSaleModal()')` (`src/admin.ts:608`). |
| `editSale(id)` | `src/admin.ts:582` | Load `currentSales.find`, clear type/region filters, call `updateSaleItemSelect()`, fill all sale fields + `hide_servers` checkbox, title Edit. |
| `saleForm submit` | `src/admin.ts:610` | Gather 9 fields `customer_name,item_id,start_date,expire_date,hwid,announce,announce_url,profile_lock,hide_servers` → POST/PUT → hide → `loadSales()`. |
| `deleteSale(id)` | `src/admin.ts:657` | Confirm → DELETE → reload. |

### Categories SPA Functions

| Function | Line | Contract |
|----------|------|----------|
| `loadCategories()` | `src/admin.ts:664` | Parallel `fetch` 4 endpoints, `renderList` for types/regions/volumes lists, custom render for clean-ips with region badge, renders checkbox grid `#clean-ips-container` for VLESS picker, hydrates `i-type`/`i-region`/`i-volume` dropdowns via `renderOptions` + `s-filter-*` via `renderFilterOptions`. |
| `addCleanIp(e)` | `src/admin.ts:714` | `preventDefault`, reads `cleanIpInput` + `cleanIpRegionInput`, POST `clean-ips` then reload. |
| `addCategory(e,type,inputId,fieldName)` | `src/admin.ts:733` | Generic add for types/regions/volumes. Reads val, `{[fieldName]:val}` POST then reload. |
| `deleteCategory(id,type)` | `src/admin.ts:749` | Confirm → `DELETE /api/admin/${type}/${id}` → reload. |

### VLESS Functions

| Function | Line | Contract |
|----------|------|----------|
| `i-key input listener` | `src/admin.ts:758` | Classifies input as single VLESS URI, single VLESS JSON, multi-URI, multi-JSON. Toggles `#clean-ips-section`, sets `originalVlessString` if first detection. If edit leaves VLESS shape, clears. |
| `processVlessKeys()` | `src/admin.ts:805` | If `originalVlessString` empty abort. Gather checked `clean-ip-checkbox`. If none restore original. Else branch: `isJson` → clone JSON patching addresses & names; else URI branch `new URL` patch hostname+hash; always append original rehashed. Join `\n` into `#i-key`. |
| `#itemModal click` guard | `src/admin.ts:896` | (note: condition checks `hidden` — effectively never fires while open; kept for intent). |

## Cross-File Call Graph (critical paths)

```
GET /              → attractions[] + renderStars/formatReviews [tourism.ts:5,94,115] → cardsHtml/chipsHtml [index.ts:10] → layout() [ui.ts:1] (no DB, no auth)
GET /login         → loginHtml [admin.ts:3] → layout()
  POST /api/login  → hashPassword() [db.ts:5] → DB admins → setCookie
GET /admin         → adminUiMiddleware [auth.ts:16] → adminHtml [admin.ts:41] → layout()
  showTab()        → loadItems()/loadSales()/loadCategories()
    loadItems()    → GET /api/admin/items [api.ts:52] (authMiddleware [auth.ts:7])
    loadSales()    → GET /api/admin/sales [api.ts:106]
    loadCategories() → GET /api/admin/{types,regions,volumes,clean-ips}
  openItemModal/editItem → calculateCustomHeader() / i-key listener / processVlessKeys()
  itemForm submit  → POST|PUT /api/admin/items [api.ts:62,85]
GET /sub/:link     → 6-phase pipeline [index.ts:122]
```

## Edit Safety Matrix

| You want to… | Touch | Keep intact | Verify |
|--------------|-------|-------------|--------|
| Add auth provider | `src/auth.ts:25` handler | `src/db.ts:5` hash unless migrating | `POST /api/login` roundtrip |
| Add D1 binding | `wrangler.jsonc:24` + `src/db.ts:1` | `cf-typegen` output `worker-configuration.d.ts` | `npm run cf-typegen` |
| Change Items shape | `schema.sql:19` + `src/api.ts:62,85` + `src/index.ts:124` SELECT + `src/admin.ts:144` modal | Deterministic ID rule `src/api.ts:66` | `POST` then `GET /api/admin/items` reflects row |
| Modify sub logic | `src/index.ts:122` | Dual-mode guarantee: clients base64/JSON, browsers HTML | `curl -H 'User-Agent:Mozilla' vs v2ray` |
