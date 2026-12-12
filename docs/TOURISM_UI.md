# TOURISM_UI.md — Static Tourism Facade Spec

> For UI / facade AI agents. This is the TripAdvisor clone at `GET /` (`src/index.ts:10` + `src/tourism.ts:1`). English-only, static visual chips, no admin link, **real place images (Wikimedia Commons)**, hidden login.

## 1. Goal & Constraints

- **Goal:** Public landing mimics https://www.tripadvisor.com/Attractions-g294190-Activities-Myanmar.html — "The Best Places to Visit in Myanmar". No VPN pricing, no Burmese text, no Telegram CTA remains on `/`. Admin login stays at `GET /login` (`src/index.ts:119`) with no visible link from facade.
- **Images:** Real place images via Wikimedia Commons (sourced via Wikipedia `pageimages` API `prop=pageimages&piprop=original`) — e.g., Bagan `8/89/Bagan%2C_Burma.jpg`, Shwedagon `c/c4/Shwedagon_Pagoda_2017.jpg`, Inle `d/d8/Inle_Lake_(Myanmar).jpg` etc. Original URLs `https://upload.wikimedia.org/wikipedia/commons/...` with `referrerpolicy="no-referrer"` + `loading="lazy"` per card. No generic Unsplash placeholders for cards/hero (sidebar previously unsplash, now also Wikimedia Inle Lake).
- **Interactivity:** Filter chips are static visual (`src/index.ts:17`). First chip "All" is active `#00AA6C`, others `border-gray-300 hover:bg-gray-50`. No JS filtering.
- **Shell:** Still uses `layout()` (`src/ui.ts:1`) Tailwind CDN `https://cdn.tailwindcss.com`. Tourism injects scoped `<style>` for `.line-clamp-3` etc inside its `layout()` call, does not touch `src/ui.ts`.
- **Data:** Static array `attractions: Attraction[]` (`src/tourism.ts:5`) — 12 items. No DB.

## 2. File Roles

| Path | Role | Key Exports / Loc |
|------|------|-------------------|
| `src/tourism.ts:1` | Data + helpers | `Attraction` type, `attractions` (12), `renderStars(rating)` (`src/tourism.ts:94`), `formatReviews(n)` (`src/tourism.ts:115`) |
| `src/index.ts:10` | Facade route | `app.get('/')` builds `chipsHtml` + `cardsHtml` via `attractions.map` + `renderStars`/`formatReviews` then `layout('The Best Places to Visit in Myanmar | Myanmar Travel Guide', html)` |
| `src/ui.ts:1` | Shell | Untouched |
| `src/admin.ts:3` | Login | Untouched — retains its own styling |

## 3. Visual Tokens

- **Green:** `#00AA6C` primary (active chip, "See tours" button, rank badge, sidebar CTA). Hover `#009058`.
- **Header:** white, `border-gray-200`, `h-[56px]`, sticky top-0, z-40.
- **Logo:** green circle `#00AA6C` with globe SVG + wordmark `Myanmar Guide`.
- **Nav:** desktop `Hotels | Things to Do (active black pill) | Restaurants | Flights | Vacation Rentals` — `px-3 py-2 rounded-full`.
- **Search:** `bg-gray-100 rounded-full` hidden on mobile, `w-[280px]`.
- **Cards:** `bg-white rounded-xl border-gray-200 shadow-sm hover:shadow-lg` — rank badge `top-3 left-3 bg-white/95 rounded-full` with green number circle, heart save `top-3 right-3`. Body `p-4`, title `font-bold text-[16px]`, rating row `text-[#00AA6C]` stars + `4.9 • 66,854 reviews`, location `MapPin 3px gray`, category `text-[11px]`, desc `text-[13px] line-clamp-3`, buttons `See tours #00AA6C` + `Learn more border`.
- **Hero:** `rounded-xl overflow-hidden h-[280px] md:h-[360px]` with Bagan sunrise image, `bg-gradient-to-t from-black/60` overlay, badge `bg-white/95 text-xs`, bottom-left title, hidden mobile counter `24 traveler photos`.
- **Sidebar:** right `w 340px` on lg grid `[1fr_340px]`, map card `h-44` + at-a-glance list, plan trip links with colored circles `#E6F7F1/#FFF1E6/#E6F0FF`, green testimonial card `#00AA6C`.
- **Footer:** `bg-[#FAF1E4] border-[#E8DCC8]` 4-col grid + bottom bar `© 2026 MyanmarGuide`.

## 4. Layout Structure (DOM order)

```
header.sticky (logo + nav + search + sign-in)
nav.breadcrumb (Asia > Myanmar > Attractions) + h1 + Travelers' Choice badge + Share/Save
div.hero (16:9 image + gradient + text)
div.filters (chips scroll x)
div.grid lg:[1fr_340px]
  ├ div.cardsWrapper
  │   ├ h2 "Top attractions" + count
  │   ├ div.grid md:2 (12 articles)
  │   └ div.cta banner (Explore all tours)
  └ aside (map + at-a-glance + plan links + testimonial)
footer (4 grid + bottom bar)
```

Tailwind max-w `1280px` (`max-w-[1280px] mx-auto px-4`).

## 5. Data Contract

`Attraction` (`src/tourism.ts:1`)

```ts
{
  rank: number,        // 1..12, rendered as green circle badge
  title: string,       // e.g., "Bagan Temples" → shown as "1. Bagan Temples"
  location: string,    // "Bagan, Mandalay Region"
  category: string,    // "Ancient Ruins • Religious Sites"
  image: string,       // Wikimedia Commons real image URL `https://upload.wikimedia.org/wikipedia/commons/...`
  rating: number,      // 4.4–4.9 → stars via renderStars()
  reviews: number,     // formatted via formatReviews → "66,854"
  description: string, // 1–2 sentences
}
```

Full list rank order (`src/tourism.ts:7-133`) with real Wikimedia images (via Wikipedia pageimages `action=query&prop=pageimages`): 1 Bagan `8/89/Bagan%2C_Burma.jpg` (`66854`), 2 Shwedagon `c/c4/Shwedagon_Pagoda_2017.jpg` (`45210`), 3 Inle Lake `d/d8/Inle_Lake_(Myanmar).jpg` (`32114`), 4 Mandalay Hill `8/8d/Mandalay_Hill_3.jpg` (`18742`), 5 U Bein Bridge `1/1c/U_Bein_Bridge%2C_Mandalay.jpg` (`15390`), 6 Golden Rock `e/eb/Golden_Rock.JPG` (`12880`), 7 Ngapali Beach `a/ad/Ngapali_beach_and_surrounding_area%2C_Rakhine_State_05.jpg` (`9874`), 8 Myauk-U `9/92/MysticalMraukU.jpg` (`4211`), 9 Kakku `4/49/Kakku_Pagodas.jpg` (`3895`), 10 Kalaw `c/cb/Kalaw_21.jpg` (`6752`), 11 Mount Popa `7/76/Mount_Popa.JPG` (`5431`), 12 Pyin Oo Lwin `7/71/Pyinoolwin_--_Downtown.JPG` (`3120`). Hero uses Bagan `8/89/Bagan%2C_Burma.jpg` at full width; sidebar map uses Inle Lake real image `d/d8/Inle_Lake_(Myanmar).jpg`.

## 6. Helpers

- `renderStars(rating:number): string` (`src/tourism.ts:94`): `floor` full green `#00AA6C`, optional half via `linearGradient id="half"` 50/50, rest empty `stroke #CBD5E1`. Returns 5 SVGs `w-3.5 h-3.5 inline`.
- `formatReviews(n:number): string` (`src/tourism.ts:115`): `n.toLocaleString('en-US')`.

## 7. Verification for Agents

- [ ] `GET /` contains `<title>.*The Best Places to Visit in Myanmar` and `"MyanmarGuide"` header and hero image `Bagan%2C_Burma.jpg` (upload.wikimedia.org `8/89/Bagan`) and `Top attractions` and `12 places`
- [ ] `GET /` cards count = 12, each has `Top attraction` badge and `See tours` + `Learn more` buttons and stars; each card `<img>` src is `upload.wikimedia.org/wikipedia/commons/...` real place image (see §5 list), not unsplash placeholder, with `referrerpolicy="no-referrer"` and `loading="lazy"`
- [ ] `GET /` contains no `Premium VPN`, no `50GB`, no `MMK` VPN pricing, no `H2 Tunnel`, no Burmese script
- [ ] `GET /` chips include `Temples & Pagodas` static, active chip is `bg-[#00AA6C]`
- [ ] `GET /login` still shows `Admin Panel` form (`src/admin.ts:3`), not tourism-themed
- [ ] All images are Wikimedia Commons `upload.wikimedia.org/wikipedia/commons/` (12 cards + hero Bagan + sidebar Inle Lake = 14 wikimedia images), not unsplash generic; verify `curl -I` 200 for each
- [ ] `GET /admin` without cookie → `302 /login`; with cookie → admin SPA unchanged
- [ ] `/sub/:link` logic untouched (`src/index.ts:122`+)

## 8. Extension Recipes

- **Add attraction:** append to `attractions` array (`src/tourism.ts:5`), image must be Wikimedia Commons `upload.wikimedia.org/wikipedia/commons/...` via Wikipedia `pageimages` API (`prop=pageimages&piprop=original`) or Commons `search` + `imageinfo` (use real place file, not generic unsplash), `rating` 0–5, `reviews` int. Auto appears in grid, update sidebar count text from `${attractions.length}` if dynamic.
- **Change hero:** swap hero `<img src="">` in `src/index.ts:124` hero block — keep grad overlay, use Wikimedia real Bagan `8/89/Bagan%2C_Burma.jpg`.
- **Enable chip filter:** add small inline JS after grid `document.querySelectorAll(chips).onclick => filter cards by category substring` — recommend keeping static as per spec.
- **Localize:** translate titles/descs in `attractions` — ensure `formatReviews` still en-US.

## 9. Anti-patterns

- Do NOT add admin/ VPN link to footer/anything on `/` — per spec hidden entry only via direct `/login`.
- Do NOT replace Wikimedia real images with generic Unsplash placeholders without real-place verification — cards must be real Bagan/Shwedagon/etc via Wikimedia/Commons, not generic beach/mountain unsplash `photo-150...`.
- Do NOT replace Wikimedia with local `public/` assets without enabling Workers Static Assets (`wrangler.jsonc` assets) — not currently configured.
- Do NOT move tourism data to D1 — static requirement keeps facade decoupled from DB/migrations.
- Do NOT use `source.unsplash.com` (deprecated) — if fallback to Unsplash needed, use `images.unsplash.com/photo-...` with verified place-specific ID.

## 10. Source Attribution

Wikimedia Commons real images via Wikipedia `prop=pageimages&piprop=original` / Commons `imageinfo` (all 200 HEAD):
- Bagan Temples `8/89/Bagan%2C_Burma.jpg` (Bagan page)
- Shwedagon Pagoda `c/c4/Shwedagon_Pagoda_2017.jpg` (Shwedagon Pagoda page)
- Inle Lake `d/d8/Inle_Lake_(Myanmar).jpg` (Inle Lake page) — also used for hero fallback? hero uses Bagan, sidebar uses Inle
- Mandalay Hill `8/8d/Mandalay_Hill_3.jpg` (Mandalay Hill page)
- U Bein Bridge `1/1c/U_Bein_Bridge%2C_Mandalay.jpg` (U Bein Bridge page)
- Golden Rock `e/eb/Golden_Rock.JPG` (Kyaiktiyo Pagoda page)
- Ngapali Beach `a/ad/Ngapali_beach_and_surrounding_area%2C_Rakhine_State_05.jpg` (Ngapali Beach page `6505895`)
- Mrauk U `9/92/MysticalMraukU.jpg` (Mrauk U page)
- Kakku Pagodas `4/49/Kakku_Pagodas.jpg` (Commons File:Kakku Pagodas.jpg `71911985` via `action=query&list=search&srsearch=Kakku`)
- Kalaw `c/cb/Kalaw_21.jpg` (Kalaw page)
- Mount Popa `7/76/Mount_Popa.JPG` (Mount Popa page `3667107`)
- Pyin Oo Lwin `7/71/Pyinoolwin_--_Downtown.JPG` (Pyin Oo Lwin page `2116446`)
- Hero: Bagan `8/89/Bagan%2C_Burma.jpg`; Sidebar map: Inle Lake `d/d8/Inle_Lake_(Myanmar).jpg`
