# AGENTS.md — H2 Xray (h2v2) — AI Agent Guide

> **Project:** `h2-xray` — Premium VPN / V2Ray Subscription Management Platform
> **Stack:** Cloudflare Workers + Hono + D1 (SQLite) + TailwindCSS
> **Entry:** `src/index.ts:1` | **Config:** `wrangler.jsonc:1` | **DB:** `schema.sql:1`
> **For:** AI coding agents (Muse Spark, Cursor, Copilot, Claude Code, etc.) that need to read, modify, or extend this codebase autonomously.

---

## 1. Quick Start for Agents

```bash
npm install          # install deps (hono ^4.12.2, wrangler ^4.4.0)
npm run dev          # wrangler dev — local worker + D1
npm run deploy       # wrangler deploy --minify
npm run cf-typegen   # regenerate CloudflareBindings types
```

**Bindings:** `DB` (D1Database `v2ray-db` id `35f75b7e-025f-4929-b41d-c6263c297fbe`) — `wrangler.jsonc:24`.
**Env interface:** `src/db.ts:1` — `interface Env { DB: D1Database }`.

### Project Invariants (DO NOT BREAK)

1. **Auth is cookie-based** — `auth_session=valid_admin` with `httpOnly, secure, SameSite=Strict` — `src/auth.ts:39`. No JWT, no API keys.
2. **Password hashing is SHA-256** — `src/db.ts:5` `hashPassword()` — not bcrypt. Keep consistent for admin seeding.
3. **Item IDs are deterministic** — `src/api.ts:66` `${TYPE}${REGION}${COUNT+1}` — not UUID. Affects `sales.item_id` FK.
4. **Subscription endpoint is dual-mode** — `src/index.ts:122` `GET /sub/:link` returns base64-encoded `v2ray_key` for clients, HTML preview for browsers (UA sniff `src/index.ts:156`).
5. **No migrations folder committed** — `schema.sql:1` is canonical. Wrangler points to `migrations` dir that may be empty.

---

## 2. Repository Map

| Path | Role | Key Exports |
|------|------|-------------|
| `src/index.ts` | Worker entry, route mounting, public pages + `/sub/:link` logic | `default app` |
| `src/api.ts` | Protected CRUD APIs under `/api/admin` | `apiApp` |
| `src/auth.ts` | Login/logout + `authMiddleware` / `adminUiMiddleware` | `authApp`, `authMiddleware`, `adminUiMiddleware` |
| `src/db.ts` | Env type + `hashPassword()` helper | `Env`, `hashPassword()` |
| `src/tourism.ts` | Static tourism data + star helpers (facade) | `attractions`, `renderStars`, `formatReviews` |
| `src/admin.ts` | Full admin SPA HTML + inline JS (items/sales/categories) | `loginHtml`, `adminHtml` |
| `src/ui.ts` | `layout()` HTML shell with Tailwind + toast system | `layout()` |
| `schema.sql` | Canonical DDL for all 7 tables | — |
| `wrangler.jsonc` | Worker name `h2-xray`, D1 binding | — |

### Route Tree (mounted in `src/index.ts:116`)

```
/                → Tourism facade — “Best Places in Myanmar” (public, static, no DB) — `src/index.ts:10` + `src/tourism.ts:1`
/login           → Admin login page (public, unchanged)
/admin           → Admin dashboard (protected via adminUiMiddleware)
/api/login       → POST auth (public)
/api/logout      → POST clear cookie (public)
/api/admin/*     → CRUD (protected via authMiddleware)
/sub/:link       → Subscription delivery (public, per-sale)
```

---

## 3. What the System Does (30-sec)

H2 Tunnel sells VPN data plans (50GB/100GB/200GB/500GB). Admins create **Items** (V2Ray keys + metadata), then create **Sales** that link a customer to an Item and generate a unique `generated_sub_link` UUID. Customers fetch the key at `/sub/:link?key=<id>`. The worker handles VLESS Clean-IP multiplexing, `Subscription-Userinfo` resolution, Happ-only AES-128-GCM delivery when its UA has a matching `?key=` (required `encrypt-tag` header), HWID/OS locking, and browser-friendly QR/HTML view. Valid non-Happ requests get verification HTML and detail UI, never a subscription body; unkeyed requests receive 404.

---

## 4. Documentation Index

| Doc | Purpose | Audience |
|-----|---------|----------|
| `docs/FEATURES.md` | Complete feature catalog with UX descriptions and acceptance criteria | Product + AI planner agents |
| `docs/FUNCTIONS.md` | Function-level reference per file (`file:line` anchored) | Code-gen / refactor agents |
| `docs/API.md` | REST contract, request/response schemas, cURL examples | Integration / test agents |
| `docs/ARCHITECTURE.md` | Data model, request lifecycle, security model, extension points | Architect / review agents |
| `docs/TOURISM_UI.md` | Static tourism facade spec (TripAdvisor clone, images, cards, layout) | UI / facade agents |

Read those files before making changes. They contain file:line citations for every claim.

---

## 5. Agent Task Recipes

### Add a new API endpoint
1. Edit `src/api.ts` — add route inside `apiApp` (already behind `authMiddleware` — `src/api.ts:7`).
2. If it needs a new table/column, update `schema.sql` and note migration.
3. Add frontend call in `src/admin.ts` inline JS (search `fetch('/api/admin/`).
4. Verify: `npm run dev` + `curl -b auth_session=valid_admin http://localhost:8787/api/admin/<new>`.

### Add a new Item field
1. `schema.sql:19` — add column to `items`.
2. `src/api.ts:62` + `85` — extend `POST /items` + `PUT /items/:id` destructuring + SQL.
3. `src/index.ts:124` — include in `/sub/:link` SELECT if needed for client output.
4. `src/admin.ts:149` — add input to `#itemModal` + wire up in `editItem()` (`src/admin.ts:403`) + submit handler (`src/admin.ts:536`).

### Change Subscription Logic
- Core is `src/index.ts:122` `app.get('/sub/:link', ...)`. A matching `?key=` is mandatory. Handles concerns in order: DB lookup → HWID lock → OS lock → `Subscription-Userinfo` resolution → base64/JSON output with `#` metadata comments → Happ-only AES-128-GCM transform. The `encrypt-tag` header is allowed only on that Happ branch; non-Happ UAs are redirected to the verification UI.
- Test both branches: `User-Agent: Mozilla` (HTML) vs `User-Agent: v2ray` (raw).

### Add Admin Auth Logic
- `src/auth.ts:25` — login handler; `src/auth.ts:7` / `16` — middlewares. Cookie name is hardcoded `auth_session` value `valid_admin`. Changing it requires updating both middlewares and `src/admin.ts:247` logout.

---

## 6. Conventions for AI Agents

- **Cite file:line** when referencing code (e.g., `src/api.ts:11`).
- **No new dependencies** without checking `package.json:9` — keep `hono` + `wrangler` only unless justified.
- **Tailwind via CDN** — `src/ui.ts:8` `<script src="https://cdn.tailwindcss.com">`. No build step.
- **Inline JS pattern** — Admin JS is a template string in `src/admin.ts:41` passed as `script` arg to `layout()` (`src/ui.ts:1`). Edit there, not in separate files.
- **No .env** — D1 is bound via `wrangler.jsonc:24`. Local dev uses `wrangler dev` with `--local` D1.
- **Confirm before deploy** — always run `npm run cf-typegen` if you touch `wrangler.jsonc`.

---

## 7. Common Pitfalls

| Pitfall | Why |
|---------|-----|
| Using `find`/`grep` bash for code search | Use Read/Grep tools; `src/admin.ts` is 907 lines — read slices |
| Creating separate `.js` files for admin logic | The pattern is inline template string; splitting breaks `layout()` injection |
| Returning JSON from `/sub/:link` | Must return `c.text(btoa(...))` for clients, `c.html(...)` only for browsers |
| Using `COUNT(*) as count` without alias handling | D1 returns `{ count: number }` — cast as in `src/api.ts:69` |
| Forgetting `hide_servers` is INTEGER 0/1 | API normalizes boolean → int via `? 1 : 0` — `src/api.ts:125` |

---

## 8. Verification Checklist (run before PR)

- [ ] `npm run cf-typegen` succeeds if bindings changed
- [ ] `npx wrangler dev --local` serves `GET /` returns “Best Places in Myanmar” hero + 12 cards (from `src/tourism.ts:5`)
- [ ] `GET /` contains no VPN pricing, no burmese text, no Telegram CTA
- [ ] `GET /login` still serves admin login (unchanged, hidden from facade)
- [ ] `POST /api/login` with valid hash returns `auth_session` cookie
- [ ] `GET /api/admin/items` without cookie returns `401` (`src/auth.ts:11`)
- [ ] `GET /sub/:link` with browser UA returns HTML with QR; with `v2ray` UA returns base64
- [ ] Admin modals open/close and `fetch()` calls hit correct `/api/admin/*` paths

---

*Generated for AI agents. Last audited against commit at 2026-02-26. See `docs/` for deep dives.*
