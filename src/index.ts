import { Hono } from 'hono'
import { Env } from './db'
import { formatExpiryDate, resolveSubscriptionInfo } from './subscription'
import { authApp, adminUiMiddleware } from './auth'
import { apiApp } from './api'
import { layout } from './ui'
import { adminHtml, loginHtml } from './admin'
import { attractions, renderStars, formatReviews } from './tourism'

const app = new Hono<{ Bindings: Env }>()

// Secret gate: hide real workers.dev origin. Direct *.workers.dev hits must
// carry x-proxy-secret (injected by our own Vercel/Deno proxies). The old
// x-forwarded-host / x-vercel-* bypasses were client-spoofable, so they are
// removed. Admin: add an `x-proxy-secret` header (e.g. via ModHeader) when
// opening the origin directly; normal users always go via the proxy domain.
const TOURISM_404_HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Page not found | MyanmarGuide</title><script src="https://cdn.tailwindcss.com"></script></head><body class="bg-white text-gray-900 min-h-screen flex items-center justify-center p-6"><div class="max-w-md w-full text-center"><div class="w-12 h-12 mx-auto rounded-full bg-[#00AA6C] flex items-center justify-center text-white font-extrabold text-xl">M</div><h1 class="text-2xl font-extrabold mt-4">Page not found</h1><p class="text-sm text-gray-600 mt-2">The guide you are looking for has moved or never existed. Explore top attractions in Myanmar instead.</p><a href="/" class="inline-block mt-5 bg-[#00AA6C] hover:bg-[#009058] text-white text-sm font-bold rounded-full px-6 py-2.5">Back to MyanmarGuide</a></div></body></html>`

function tourism404(c: any) {
  c.header('X-Robots-Tag', 'noindex, nofollow, noarchive')
  c.header('Cache-Control', 'public, max-age=300')
  return c.html(TOURISM_404_HTML, 404)
}

app.use('*', async (c, next) => {
  const host = (c.req.header('host') || '').toLowerCase()
  if (host.endsWith('.workers.dev')) {
    const secret = c.env.PROXY_SECRET
    // Fail closed: no secret configured, or header mismatch → tourism 404.
    // Never reveal whether the path exists (no "Not Found" text oracle).
    if (!secret || c.req.header('x-proxy-secret') !== secret) {
      return tourism404(c)
    }
  }
  await next()
})

app.get('/robots.txt', (c) => {
  c.header('Content-Type', 'text/plain; charset=utf-8')
  c.header('Cache-Control', 'public, max-age=86400')
  return c.text('User-agent: *\nAllow: /\nDisallow: /book/\nDisallow: /sub/\nDisallow: /admin\nDisallow: /api/\nSitemap: /sitemap.xml\n')
})

app.get('/sitemap.xml', (c) => {
  c.header('Content-Type', 'application/xml; charset=utf-8')
  c.header('Cache-Control', 'public, max-age=86400')
  return c.text(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>/</loc><changefreq>daily</changefreq><priority>1.0</priority></url></urlset>`)
})

app.get('/favicon.ico', (c) => new Response(null, { status: 204 }))

app.get('/', (c) => {
  const filterChips = ['All', 'Temples & Pagodas', 'Nature & Parks', 'Historical Sites', 'Lakes & Rivers', 'Beaches', 'Hiking Trails']
  const cardsHtml = attractions.map(a => `
    <article class="bg-white rounded-xl overflow-hidden border border-gray-200 shadow-sm hover:shadow-lg transition flex flex-col">
      <div class="relative">
        <img src="${a.image}" alt="${a.title}" class="w-full h-48 object-cover" loading="lazy" referrerpolicy="no-referrer" />
        <div class="absolute top-3 left-3 bg-white/95 backdrop-blur px-2.5 py-1 rounded-full text-xs font-bold text-gray-800 shadow flex items-center gap-1.5">
          <span class="w-5 h-5 rounded-full bg-[#00AA6C] text-white flex items-center justify-center text-[11px] font-extrabold">${a.rank}</span>
          Top attraction
        </div>
        <button class="absolute top-3 right-3 w-8 h-8 bg-white/95 backdrop-blur rounded-full flex items-center justify-center shadow hover:bg-white transition" aria-label="Save">
          <svg class="w-4 h-4 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>
        </button>
      </div>
      <div class="p-4 flex flex-col flex-1">
        <h3 class="font-bold text-[16px] leading-tight text-gray-900 hover:underline cursor-pointer">${a.rank}. ${a.title}</h3>
        <div class="flex items-center gap-1.5 mt-1">
          <span class="flex items-center gap-0.5">${renderStars(a.rating)}</span>
          <span class="text-xs text-gray-600">${a.rating.toFixed(1)}</span>
          <span class="text-xs text-gray-500">• ${formatReviews(a.reviews)} reviews</span>
        </div>
        <div class="text-[11px] text-gray-500 mt-1.5 flex items-center gap-1.5 flex-wrap">
          <svg class="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
          ${a.location}
        </div>
        <div class="text-[11px] font-medium text-gray-500 mt-1">${a.category}</div>
        <p class="text-[13px] leading-snug text-gray-600 mt-2 line-clamp-3 flex-1">${a.description}</p>
        <div class="flex gap-2 mt-3">
          <a href="#" class="flex-1 text-center text-xs font-bold bg-[#00AA6C] hover:bg-[#009058] text-white px-3 py-2 rounded-full transition">See tours</a>
          <a href="#" class="text-xs font-bold border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-full transition">Learn more</a>
        </div>
      </div>
    </article>
  `).join('')

  const chipsHtml = filterChips.map((chip, i) => `
    <button class="px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap border transition ${i === 0 ? 'bg-[#00AA6C] text-white border-[#00AA6C]' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}">${chip}</button>
  `).join('')

  return c.html(layout('The Best Places to Visit in Myanmar | Myanmar Travel Guide', `
    <style>
      .ta-green { color: #00AA6C; }
      .ta-bg-green { background-color: #00AA6C; }
      .line-clamp-3 { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    </style>
    <!-- TripAdvisor-style Header -->
    <header class="sticky top-0 z-40 bg-white border-b border-gray-200">
      <div class="max-w-[1280px] mx-auto px-4">
        <div class="flex items-center justify-between h-[56px] gap-4">
          <div class="flex items-center gap-6">
            <a href="/" class="flex items-center gap-2">
              <span class="w-8 h-8 rounded-full bg-[#00AA6C] flex items-center justify-center">
                <svg class="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>
              </span>
              <span class="font-extrabold text-xl tracking-tight text-gray-900">Myanmar<span class="font-normal">Guide</span></span>
            </a>
            <nav class="hidden lg:flex items-center gap-1 text-sm font-medium">
              <a href="#" class="px-3 py-2 rounded-full hover:bg-gray-100">Hotels</a>
              <a href="#" class="px-3 py-2 rounded-full bg-gray-900 text-white">Things to Do</a>
              <a href="#" class="px-3 py-2 rounded-full hover:bg-gray-100">Restaurants</a>
              <a href="#" class="px-3 py-2 rounded-full hover:bg-gray-100">Flights</a>
              <a href="#" class="px-3 py-2 rounded-full hover:bg-gray-100">Vacation Rentals</a>
            </nav>
          </div>
          <div class="flex items-center gap-2">
            <div class="hidden md:flex items-center gap-2 bg-gray-100 rounded-full px-3 py-1.5 w-[280px]">
              <svg class="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
              <input placeholder="Where to?" class="bg-transparent outline-none text-sm w-full placeholder-gray-500" />
            </div>
            <button class="hidden md:inline-flex items-center gap-1.5 text-sm font-bold border border-gray-300 rounded-full px-4 py-1.5 hover:bg-gray-50">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              EN
            </button>
            <a href="#" class="hidden md:inline-flex bg-[#00AA6C] hover:bg-[#009058] text-white text-sm font-bold rounded-full px-5 py-2 transition">Sign in</a>
            <button class="lg:hidden p-2 rounded-full hover:bg-gray-100">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/></svg>
            </button>
          </div>
        </div>
      </div>
    </header>

    <!-- Breadcrumb + Title -->
    <div class="bg-white">
      <div class="max-w-[1280px] mx-auto px-4 pt-4">
        <nav class="text-xs text-gray-500 flex items-center gap-1 flex-wrap">
          <a href="#" class="hover:underline">Asia</a><span>›</span><a href="#" class="hover:underline">Myanmar</a><span>›</span><span class="text-gray-700">Attractions</span>
        </nav>
        <div class="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mt-3">
          <div>
            <h1 class="text-[28px] md:text-[32px] font-extrabold leading-tight text-gray-900">The Best Places to Visit in Myanmar</h1>
            <p class="text-sm text-gray-600 mt-1">Top attractions — from ancient Bagan temples to tranquil Inle Lake — based on traveler reviews</p>
            <div class="flex items-center gap-2 mt-2 text-xs">
              <span class="inline-flex items-center gap-1 bg-[#FFF7CC] border border-[#FFE69A] px-2 py-1 rounded-full font-medium"><span class="w-4 h-4 rounded-full bg-[#FFC800] flex items-center justify-center text-[10px]">★</span> Travelers' Choice 2026</span>
              <span class="text-gray-500">12 places • 185,000+ reviews</span>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button class="inline-flex items-center gap-1.5 border border-gray-300 rounded-full px-4 py-2 text-sm font-bold hover:bg-gray-50">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/></svg>
              Share
            </button>
            <button class="inline-flex items-center gap-1.5 border border-gray-300 rounded-full px-4 py-2 text-sm font-bold hover:bg-gray-50">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>
              Save
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Hero -->
    <div class="max-w-[1280px] mx-auto px-4 mt-4">
      <div class="relative rounded-xl overflow-hidden h-[280px] md:h-[360px]">
        <img src="https://upload.wikimedia.org/wikipedia/commons/8/89/Bagan%2C_Burma.jpg" alt="Bagan sunrise - real Bagan temples" class="w-full h-full object-cover" referrerpolicy="no-referrer" />
        <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent"></div>
        <div class="absolute bottom-0 left-0 p-4 md:p-6 text-white max-w-2xl">
          <div class="inline-flex items-center gap-2 bg-white/95 text-gray-900 text-xs font-bold px-3 py-1 rounded-full">Essential Myanmar • UNESCO World Heritage</div>
          <h2 class="text-xl md:text-2xl font-extrabold mt-2 leading-tight">Bagan at sunrise: 2,000 temples in one plain</h2>
          <p class="text-sm text-white/90 mt-1 line-clamp-2">The ancient Pagan Kingdom left a desert plain covered with brick temples. Hot-air balloons drift over the stupas at dawn — the signature Myanmar experience.</p>
        </div>
        <div class="absolute bottom-3 right-3 hidden md:flex items-center gap-2 bg-black/60 backdrop-blur text-white text-xs px-3 py-1.5 rounded-full">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
          24 traveler photos
        </div>
      </div>
    </div>

    <!-- Filters + Layout -->
    <div class="max-w-[1280px] mx-auto px-4 mt-5">
      <div class="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        ${chipsHtml}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 mt-4">
        <!-- Left: cards -->
        <div>
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-extrabold text-gray-900">Top attractions</h2>
            <span class="text-xs text-gray-500">${attractions.length} places sorted by traveler favorites</span>
          </div>
          <p class="text-xs text-gray-500 mt-1">Travelers' Choice Best of the Best — based on reviews and ratings from the past 12 months</p>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            ${cardsHtml}
          </div>

          <!-- Bottom CTA -->
          <div class="mt-8 bg-[#FFF7E6] border border-[#FFE0A3] rounded-xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h3 class="font-extrabold text-gray-900">Make the most of Myanmar</h3>
              <p class="text-sm text-gray-600 mt-1">Find top-rated tours, day trips and experiences recommended by travelers.</p>
            </div>
            <a href="#" class="bg-gray-900 hover:bg-black text-white text-sm font-bold px-6 py-2.5 rounded-full whitespace-nowrap">Explore all tours</a>
          </div>
        </div>

        <!-- Right: sidebar -->
        <aside class="space-y-4">
          <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div class="h-44 bg-gray-100 relative">
              <img src="https://upload.wikimedia.org/wikipedia/commons/d/d8/Inle_Lake_%28Myanmar%29.jpg" alt="Inle Lake - real Myanmar landscape" class="w-full h-full object-cover" referrerpolicy="no-referrer" />
              <div class="absolute inset-0 bg-black/5"></div>
              <div class="absolute bottom-3 left-3 bg-white text-xs font-bold px-3 py-1.5 rounded-full shadow">Map view</div>
              <div class="absolute top-3 right-3 w-7 h-7 bg-white rounded-full flex items-center justify-center shadow">
                <svg class="w-4 h-4 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
              </div>
            </div>
            <div class="p-4">
              <h3 class="font-bold text-sm text-gray-900">Myanmar at a glance</h3>
              <ul class="mt-3 space-y-2 text-sm text-gray-600">
                <li class="flex justify-between"><span>Best time to visit</span><span class="font-medium text-gray-900">Nov – Feb</span></li>
                <li class="flex justify-between"><span>Visa on arrival</span><span class="font-medium text-gray-900">eVisa available</span></li>
                <li class="flex justify-between"><span>Currency</span><span class="font-medium text-gray-900">Kyat (MMK)</span></li>
                <li class="flex justify-between"><span>Language</span><span class="font-medium text-gray-900">Burmese</span></li>
              </ul>
              <a href="#" class="mt-4 block text-center text-sm font-bold border border-gray-300 rounded-full py-2 hover:bg-gray-50">View travel guide</a>
            </div>
          </div>

          <div class="bg-white rounded-xl border border-gray-200 p-4">
            <h3 class="font-bold text-sm text-gray-900">Plan your perfect trip</h3>
            <div class="mt-3 space-y-3">
              <a href="#" class="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 border border-gray-100">
                <span class="w-9 h-9 rounded-full bg-[#E6F7F1] flex items-center justify-center text-[#00AA6C]">✈</span>
                <div class="flex-1"><div class="text-sm font-bold text-gray-900">Find cheap flights</div><div class="text-xs text-gray-500">Compare airlines & prices</div></div>
                <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
              </a>
              <a href="#" class="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 border border-gray-100">
                <span class="w-9 h-9 rounded-full bg-[#FFF1E6] flex items-center justify-center">🏨</span>
                <div class="flex-1"><div class="text-sm font-bold text-gray-900">Browse hotels</div><div class="text-xs text-gray-500">From boutique to luxury</div></div>
                <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
              </a>
              <a href="#" class="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 border border-gray-100">
                <span class="w-9 h-9 rounded-full bg-[#E6F0FF] flex items-center justify-center">🗺</span>
                <div class="flex-1"><div class="text-sm font-bold text-gray-900">Top tours & experiences</div><div class="text-xs text-gray-500">Book with free cancellation</div></div>
                <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
              </a>
            </div>
          </div>

          <div class="bg-[#00AA6C] rounded-xl p-5 text-white">
            <div class="text-xs font-bold uppercase tracking-widest opacity-90">Travelers' Choice</div>
            <h3 class="font-extrabold text-lg leading-tight mt-1">What travelers are saying</h3>
            <div class="mt-3 bg-white/10 backdrop-blur rounded-xl p-3">
              <div class="flex items-center gap-1 text-sm">★★★★★ <span class="text-xs opacity-80">5.0</span></div>
              <p class="text-sm leading-snug mt-1">“Bagan is magical. Hot-air balloon at dawn is worth every kyat. People are incredibly welcoming.”</p>
              <div class="text-xs opacity-70 mt-2">— Sarah, visited Nov 2025</div>
            </div>
            <a href="#" class="mt-4 block text-center bg-white text-[#00AA6C] text-sm font-bold rounded-full py-2 hover:bg-gray-50">Read all reviews</a>
          </div>
        </aside>
      </div>
    </div>

    <!-- Footer mimic -->
    <footer class="mt-10 bg-[#FAF1E4] border-t border-[#E8DCC8]">
      <div class="max-w-[1280px] mx-auto px-4 py-8">
        <div class="grid grid-cols-2 md:grid-cols-4 gap-6 text-sm">
          <div>
            <div class="font-bold text-gray-900">About MyanmarGuide</div>
            <ul class="mt-2 space-y-1 text-gray-600">
              <li><a href="#" class="hover:underline">About us</a></li>
              <li><a href="#" class="hover:underline">Press</a></li>
              <li><a href="#" class="hover:underline">Careers</a></li>
              <li><a href="#" class="hover:underline">Contact</a></li>
            </ul>
          </div>
          <div>
            <div class="font-bold text-gray-900">Explore</div>
            <ul class="mt-2 space-y-1 text-gray-600">
              <li><a href="#" class="hover:underline">Bagan</a></li>
              <li><a href="#" class="hover:underline">Yangon</a></li>
              <li><a href="#" class="hover:underline">Mandalay</a></li>
              <li><a href="#" class="hover:underline">Inle Lake</a></li>
            </ul>
          </div>
          <div>
            <div class="font-bold text-gray-900">Do Business With Us</div>
            <ul class="mt-2 space-y-1 text-gray-600">
              <li><a href="#" class="hover:underline">Owners</a></li>
              <li><a href="#" class="hover:underline">Business Advantage</a></li>
              <li><a href="#" class="hover:underline">Sponsored Placements</a></li>
            </ul>
          </div>
          <div>
            <div class="font-bold text-gray-900">Get The App</div>
            <div class="mt-2 flex gap-2">
              <div class="h-8 w-24 bg-black rounded flex items-center justify-center text-white text-[10px] font-bold">App Store</div>
              <div class="h-8 w-24 bg-black rounded flex items-center justify-center text-white text-[10px] font-bold">Google Play</div>
            </div>
          </div>
        </div>
        <div class="mt-8 pt-6 border-t border-[#E8DCC8] flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-gray-500">
          <div class="flex items-center gap-2">
            <span class="w-7 h-7 rounded-full bg-black text-white flex items-center justify-center text-[10px] font-bold">©</span>
            © 2026 MyanmarGuide LLC All rights reserved.
          </div>
          <div class="flex items-center gap-3">
            <span class="font-bold text-gray-700">Myanmar • English (US) • $ USD</span>
            <span class="hidden md:inline">Terms • Privacy • Cookie consent</span>
          </div>
        </div>
      </div>
    </footer>
  `))
})

app.route('/api', authApp)
app.route('/api/admin', apiApp)

app.get('/login', (c) => c.html(loginHtml))
app.get('/admin', adminUiMiddleware, (c) => c.html(adminHtml))

function isVpnClient(ua: string): boolean {
  const u = ua.toLowerCase()
  return u.includes('v2ray') || u.includes('happ') || u.includes('sing-box') || u.includes('singbox') || u.includes('clash') || u.includes('stash') || u.includes('shadowrocket') || u.includes('quantumult') || u.includes('surge') || u.includes('loon') || u.includes('hiddify') || u.includes('nekobox') || u.includes('karing') || u.includes('streisand') || u.includes('hysteria') || u.includes('v2rayng') || u.includes('v2rayn')
}

function isHappClient(ua: string): boolean {
  return ua.toLowerCase().includes('happ')
}

function isBrowserClient(ua: string): boolean {
  return ua.includes('Mozilla') || ua.includes('AppleWebKit') || ua.includes('Chrome') || ua.includes('Safari')
}

async function fetchSubData(link: string, DB: D1Database) {
  const result = await DB.prepare(`
    SELECT i.v2ray_key, i.subscription_link, i.custom_header, i.region, i.os_limit, 
           s.customer_name, s.hwid, s.announce, s.announce_url, s.profile_lock, s.hide_servers, s.expire_date, s.start_date
    FROM sales s 
    JOIN items i ON s.item_id = i.id 
    WHERE s.generated_sub_link = ?
  `).bind(link).first<{
    v2ray_key: string,
    subscription_link: string | null,
    custom_header: string | null,
    region: string,
    os_limit: string,
    customer_name: string,
    hwid: string,
    announce: string,
    announce_url: string,
    profile_lock: string,
    hide_servers: number,
    expire_date: string | null,
    start_date: string
  }>()
  return result
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function utf8ToB64(s: string): string {
  return bytesToB64(new TextEncoder().encode(s))
}

// Happ only decrypts with keys embedded in the app itself. ?key= is a
// lookup into this public built-in table (key01–key10); a custom AES key
// cannot work — Happ would show "key is missing".
const HAPP_BUILTIN_KEYS: Record<string, string> = {
  key01: 'key01:3jk#R2d&Dd',
  key02: 'key02:+]%4ij#P"/',
  key03: 'key03:?&YNg/"L3}',
  key04: 'key04:+-4b"-?S${',
  key05: 'key05:N5<a/(~jJ\'',
  key06: 'key06:s5\\["=`uC/',
  key07: "key07:(H+b'')_@5",
  key08: "key08:W'=)[/~i9w",
  key09: "key09:'2%`C~>)_d",
  key10: "key10:)\\'h]*#7MP",
}

function happKeyForId(keyId: string): { id: string, key: string } | null {
  const id = (keyId || '').trim()
  const key = HAPP_BUILTIN_KEYS[id]
  if (!key) return null
  const keyBytes = new TextEncoder().encode(key)
  if (keyBytes.byteLength !== 16) return null
  return { id, key }
}

function happKey(c: any): { id: string, key: string } | null {
  return happKeyForId(c.env.HAPP_ENCRYPTION_KEY_ID)
}

function hasValidHappKey(c: any): boolean {
  const active = happKey(c)
  return !!active && c.req.query('key') === active.id
}

async function encryptHappSubscription(body: string, keyText: string): Promise<{ ciphertext: string, tag: string }> {
  const keyBytes = new TextEncoder().encode(keyText)
  if (keyBytes.byteLength !== 16) throw new Error('Invalid Happ encryption key')
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt'])
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: new TextEncoder().encode('kkkkkkkkkkkk'), tagLength: 128 },
    key,
    new TextEncoder().encode(body),
  ))
  const tagLength = 16
  return {
    ciphertext: bytesToB64(encrypted.slice(0, -tagLength)),
    tag: bytesToB64(encrypted.slice(-tagLength)),
  }
}

async function deliverSubscription(c: any, userAgent: string, body: string): Promise<Response> {
  const active = happKey(c)
  if (!isHappClient(userAgent) || !active || !hasValidHappKey(c)) return c.text('Not Found', 404)

  try {
    const encrypted = await encryptHappSubscription(body, active.key)
    c.header('encrypt-tag', encrypted.tag)
    return c.text(encrypted.ciphertext)
  } catch (_e) {
    console.error('Happ subscription encryption failed')
    return c.text('Internal error', 500)
  }
}

function buildSubscriptionBody(result: any, subUserInfo: string): string {
  const safeName = (result.customer_name || '').replace(/[^a-zA-Z0-9_\- ]/g, '').trim() || 'H2-Proxy'
  const profileTitle = safeName;
  const comments: string[] = []
  comments.push(`# Profile-Title: ${profileTitle}`)
  if (subUserInfo) comments.push(`# Subscription-Userinfo: ${subUserInfo}`)
  comments.push(`# Profile-Update-Interval: 8`)
  if (result.announce) comments.push(`# Announce: ${result.announce}`)
  if (result.announce_url) comments.push(`# Announce-URL: ${result.announce_url}`)
  if (result.profile_lock) comments.push(`# Profile-Lock: ${result.profile_lock}`)
  if (result.hide_servers) comments.push(`# Hide-Servers: true`)
  const key = result.v2ray_key || ''
  try {
    JSON.parse(key)
    return key
  } catch (_e) {
    const body = comments.join('\n') + '\n' + key
    // Unicode-safe base64: btoa() throws on chars outside Latin1
    // (e.g. Burmese announce text or emoji in vless remarks).
    return utf8ToB64(body)
  }
}

app.get('/book/:link', async (c) => {
  const link = c.req.param('link')
  const userAgent = c.req.header('User-Agent') || ''
  const isBrowserUA = isBrowserClient(userAgent)
  if (!hasValidHappKey(c)) {
    if (isVpnClient(userAgent)) return c.text('Not Found', 404)
    return tourism404(c)
  }
  const result = await fetchSubData(link, c.env.DB)
  // Kill the valid/invalid oracle: unknown links render the same tourism 404
  // for browsers, and a generic plain-text 404 for VPN clients.
  if (!result) {
    if (isVpnClient(userAgent)) return c.text('Not Found', 404)
    return tourism404(c)
  }

  if (result.hwid && result.hwid.trim() !== '') {
    const clientHwid = c.req.header('x-hwid') || ''
    if (clientHwid !== result.hwid) {
      const lockedHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>MyanmarGuide</title><script src="https://cdn.tailwindcss.com"></script></head><body class="bg-slate-900 text-white min-h-screen flex items-center justify-center p-4"><div class="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-xl"><div class="text-red-500 mb-4 flex justify-center"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg></div><h1 class="text-2xl font-bold text-slate-800 mb-2">Device Not Allowed</h1><p class="text-slate-600 font-medium">This guide link is locked to a specific device.</p><p class="text-xs text-slate-400 mt-6">Contact MyanmarGuide if you believe this is an error.</p></div></body></html>`
      return isBrowserUA ? c.html(lockedHtml, 403) : c.text('403 Forbidden: HWID mismatch.', 403)
    }
  }

  if (result.os_limit && result.os_limit.trim() !== '') {
    const lock = result.os_limit.toLowerCase()
    const ua = userAgent.toLowerCase()
    let allowed = false
    if (lock === 'android' && ua.includes('android')) allowed = true
    else if (lock === 'ios' && (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ios'))) allowed = true
    else if (lock === 'windows' && ua.includes('windows')) allowed = true
    else if (lock === 'mac' && ua.includes('macintosh')) allowed = true
    if (!allowed) {
      const lockedHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>MyanmarGuide</title><script src="https://cdn.tailwindcss.com"></script></head><body class="bg-slate-900 text-white min-h-screen flex items-center justify-center p-4"><div class="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-xl"><div class="text-red-500 mb-4 flex justify-center"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg></div><h1 class="text-2xl font-bold text-slate-800 mb-2">Device Not Allowed</h1><p class="text-slate-600 font-medium">This guide link is locked to <span class="text-blue-600">${result.os_limit}</span> devices.</p><p class="text-xs text-slate-400 mt-6">Contact MyanmarGuide if you believe this is an error.</p></div></body></html>`
      return isBrowserUA ? c.html(lockedHtml, 403) : c.text('403 Forbidden: Device signature mismatch.', 403)
    }
  }

  if (isHappClient(userAgent)) {
    try {
      const { subUserInfo } = await resolveSubscriptionInfo(c, result)
      // ISP stealth: no custom subscription headers — metadata is delivered
      // only as # comments inside the base64 body (VPN clients parse those).
      c.header('Content-Type', 'text/plain; charset=utf-8')
      c.header('X-Robots-Tag', 'noindex, nofollow, noarchive')
      c.header('Cache-Control', 'private, no-store')
      const body = buildSubscriptionBody(result, subUserInfo)
      return deliverSubscription(c, userAgent, body)
    } catch (e: any) {
      console.error('book subscription error', e)
      return c.text(e?.message || 'Internal error', 500)
    }
  }

  const animalsAll = [
    { key: 'cat', label: 'ကြောင်', emoji: '🐱', bg: 'from-orange-100 to-amber-100', border: 'border-orange-300' },
    { key: 'dog', label: 'ခွေး', emoji: '🐶', bg: 'from-sky-100 to-blue-100', border: 'border-sky-300' },
    { key: 'bird', label: 'ငှက်', emoji: '🐦', bg: 'from-emerald-100 to-teal-100', border: 'border-emerald-300' },
  ]
  const target = animalsAll[Math.floor(Math.random() * animalsAll.length)]
  const shuffled = [...animalsAll].sort(() => Math.random() - 0.5)

  const challengeHtml = layout('MyanmarGuide',
    `<div class="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div class="w-full max-w-xl">
        <div id="challengeBox" class="bg-white rounded-3xl shadow-2xl overflow-hidden ring-1 ring-slate-200 p-6 md:p-8">
          <div class="text-center">
            <div class="w-12 h-12 mx-auto rounded-full bg-blue-600 flex items-center justify-center text-white text-xl">✓</div>
            <h1 class="text-3xl md:text-4xl font-extrabold text-slate-800 mt-3" style="font-family:'MGHead',sans-serif">Verify you're human</h1>
            <p class="text-lg md:text-xl text-slate-500 mt-1" style="font-family:'MGHead',sans-serif"><span class="font-bold text-blue-600" style="font-family:'MGHead',sans-serif">${target.label}</span> ကို ရွေးချယ်ပေးပါ</p>
            <p class="text-xs text-slate-400 mt-1">Images are animated — tap the correct animal</p>
          </div>
          <div class="grid grid-cols-3 gap-3 md:gap-4 mt-6" id="animalGrid">
            ${shuffled.map((a, i) => `
              <button data-animal="${a.key}" class="animal-card group bg-gradient-to-br ${a.bg} border-2 ${a.border} rounded-2xl p-4 md:p-6 flex flex-col items-center gap-2 hover:scale-105 hover:shadow-lg transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500">
                <span class="text-4xl md:text-5xl select-none" style="animation: bounce 1.2s infinite; animation-delay: ${i * 0.15}s"> ${a.emoji} </span>
                <span class="text-base md:text-lg font-bold text-slate-700" style="font-family:'MGCard',sans-serif">${a.label}</span>
              </button>
            `).join('')}
          </div>
          <p id="challengeMsg" class="text-center text-sm font-medium mt-4 h-5"></p>
          <p class="text-center text-[11px] text-slate-400 mt-2">Protected by MyanmarGuide</p>
        </div>
        <div id="detailBox" class="hidden bg-white rounded-3xl shadow-2xl overflow-hidden w-full ring-1 ring-slate-200"></div>
      </div>
    </div>
    <style>
      @font-face{font-family:'MGHead';src:url('https://cdn.jsdelivr.net/gh/AppsByHtet/h2font@main/AJ05-Regular.woff2') format('woff2');font-display:swap;}
      @font-face{font-family:'MGCard';src:url('https://cdn.jsdelivr.net/gh/AppsByHtet/h2font@main/Z10-Cartoon.woff2') format('woff2');font-display:swap;}
      @keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
    </style>
    <script>
    (function(){
      const link = "${link}";
      const target = "${target.key}";
      const subscriptionKey = new URLSearchParams(window.location.search).get("key") || "";
      const storageKey = "book_verified_" + link;
      const answerKey = "book_answer_" + link;
      const detailBox = document.getElementById("detailBox");
      const challengeBox = document.getElementById("challengeBox");
      const msg = document.getElementById("challengeMsg");
      const grid = document.getElementById("animalGrid");

      function showDetail(data){
        challengeBox.classList.add("hidden");
        detailBox.classList.remove("hidden");
        detailBox.innerHTML = data.cardHtml;
        var init = function(){
          var el = document.getElementById(data.qr.el);
          if (el && window[data.qr.fn]) new window[data.qr.fn](el, data.qr.cfg);
        };
        if (window[data.qr.fn]) { init(); return; }
        var s = document.createElement("script");
        s.src = data.qr.lib;
        s.onload = init;
        s.onerror = init;
        document.head.appendChild(s);
      }

      async function verify(answer, expectedOverride, isAuto){
        const expected = expectedOverride !== undefined ? expectedOverride : target;
        const silent = !!isAuto;
        if (!silent) {
          msg.textContent = "လုပ်ဆောင်နေသည်...";
          msg.className = "text-center text-sm font-medium mt-4 h-5 text-blue-600";
          msg.style.fontFamily = "MGHead,sans-serif";
          grid.style.pointerEvents = "none";
          grid.style.opacity = "0.6";
          grid.querySelectorAll(".animal-card").forEach(function(b){ b.disabled = true; });
        }
        const controller = new AbortController();
        const timer = setTimeout(function(){ controller.abort(); }, 8000);
        try{
          const res = await fetch("/book/" + link + "/verify?key=" + encodeURIComponent(subscriptionKey), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answer: answer, expected: expected }), signal: controller.signal });
          clearTimeout(timer);
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Verification failed");
          sessionStorage.setItem(storageKey, "1");
          sessionStorage.setItem(answerKey, answer);
          showDetail(data);
          if (!silent) window.showToast("Verified ✓");
        } catch(e){
          clearTimeout(timer);
          if (silent) {
            try { sessionStorage.removeItem(storageKey); sessionStorage.removeItem(answerKey); } catch(_e2) {}
            msg.textContent = "";
            msg.className = "text-center text-sm font-medium mt-4 h-5";
            msg.style.fontFamily = "";
            grid.style.pointerEvents = "";
            grid.style.opacity = "";
            grid.querySelectorAll(".animal-card").forEach(function(b){ b.disabled = false; });
            return;
          }
          const isAbort = e && e.name === "AbortError";
          msg.textContent = isAbort ? "အချိန်ကြာနေပါသည်, ပြန်လည်ကြိုးစားပါ" : (e.message || "Wrong choice, try again");
          msg.className = "text-center text-sm font-medium mt-4 h-5 text-red-600";
          msg.style.fontFamily = "MGHead,sans-serif";
          setTimeout(function(){ msg.textContent = ""; msg.className = "text-center text-sm font-medium mt-4 h-5"; msg.style.fontFamily = ""; }, 2500);
        } finally {
          if (!silent) {
            grid.style.pointerEvents = "";
            grid.style.opacity = "";
            grid.querySelectorAll(".animal-card").forEach(function(b){ b.disabled = false; });
            if (msg.textContent === "လုပ်ဆောင်နေသည်...") { msg.textContent = ""; msg.style.fontFamily = ""; }
          }
        }
      }

      // Remember per session - use stored answer as expected to avoid random target mismatch on refresh
      try{
        const prev = sessionStorage.getItem(storageKey);
        const prevAns = sessionStorage.getItem(answerKey);
        if (prev === "1" && prevAns) {
          verify(prevAns, prevAns, true);
        }
      } catch(_e){}

      grid.querySelectorAll(".animal-card").forEach(function(btn){
        btn.addEventListener("click", function(){
          const ans = btn.getAttribute("data-animal");
          if (ans !== target) {
            msg.textContent = "Wrong animal, try again";
            msg.className = "text-center text-sm font-medium mt-4 h-5 text-red-600";
            btn.classList.add("ring-2","ring-red-400");
            setTimeout(function(){ msg.textContent=""; btn.classList.remove("ring-2","ring-red-400"); }, 1500);
            return;
          }
          verify(ans);
        });
      });
    })();
    </script>`
  )
  c.header('X-Robots-Tag', 'noindex, nofollow, noarchive')
  c.header('Cache-Control', 'private, no-store')
  return c.html(challengeHtml)
})

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

// Card display format: YYYY-MM-DD → DD-MM-YYYY (non-date values pass through).
function formatDdMm(iso: string): string {
  const p = iso.split('-')
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : iso
}

// Public origin for customer-facing URLs (QR, happ:// deep links).
// 1. x-forwarded-host — set by our Vercel/Deno front proxies.
// 2. Referer — the browser verify POST always carries the page URL, so the
//    public domain is known even if a stale proxy drops x-forwarded-host.
// 3. Request origin — last resort (workers.dev; only useful for direct admin tests).
function publicOrigin(c: any): string {
  const fwd = (c.req.header('x-forwarded-host') || '').split(',')[0].trim()
  if (fwd) return 'https://' + fwd
  const referer = c.req.header('referer') || c.req.header('referrer') || ''
  if (referer) {
    try {
      return new URL(referer).origin
    } catch (_e) { }
  }
  return new URL(c.req.url).origin
}

// Detail card markup is rendered server-side and only delivered by
// POST /book/:link/verify — the pre-verification challenge page must not
// contain any VPN/card markup in its HTML source.
function buildDetailCardHtml(safeName: string, subUrl: string, happSubUrl: string, totalGB: string, remainingGB: string, expireDate: string, expired: boolean, remaining: number, total: number): string {
  const e = escapeHtml
  const lowData = total > 0 && remaining < 1073741824
  const percentage = total > 0 ? Math.min(100, Math.max(0, remaining / total * 100)) : null
  const icon = (path: string) => `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
  const shield = icon('<path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Z"/><path d="m8 12 3 3 5-6"/>')
  const arrow = icon('<path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/>')
  const telegram = icon('<path d="m21 3-4 18-6-6-4 3 1-7 13-8ZM8 11l-5-2 18-6M11 15l6-7"/>')
  return `<style>
      .sub-card{font-family:MGHead,sans-serif;color:#172d3e;background:#fff;animation:sub-enter .45s ease-out both}
      .sub-card *{box-sizing:border-box}.sub-card svg{flex-shrink:0}
      .sub-hero{padding:28px 22px 30px;background:linear-gradient(135deg,#102e46,#155e75);color:#fff}
      .sub-brand{display:flex;align-items:center;gap:10px;font:700 12px/1.5 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#b9edf1}
      .sub-mark{display:grid;place-items:center;width:40px;height:40px;border:1px solid #ffffff35;border-radius:14px;background:#ffffff12}
      .sub-hero h1{font-size:clamp(24px,6vw,34px);line-height:1.45;overflow-wrap:anywhere;margin:18px 0 6px;font-weight:800}
      .sub-hero p{font-size:14px;color:#c9e8ee;margin:0}.sub-content{padding:22px;display:grid;gap:20px}
      .sub-section-label{font:700 11px/1.5 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#607888;margin:0 0 12px}
      .sub-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
      .sub-stat{border:1px solid #e4ecf0;border-radius:18px;background:#f7fafc;padding:16px 12px}
      .sub-stat.remaining{background:#edf9f7;border-color:#ceebe5}.sub-stat span{display:block;font-size:15px;color:#536d7c;line-height:1.6}
      .sub-stat strong{display:block;font-size:clamp(17px,4.7vw,24px);line-height:1.5;font-weight:800;overflow-wrap:anywhere;margin-top:6px}
      .sub-stat.remaining strong{color:${lowData ? '#b4233a' : '#117466'}}
      .sub-meter{height:7px;background:#e7eff2;border-radius:99px;overflow:hidden;margin-top:14px}.sub-meter span{display:block;height:100%;background:${lowData ? '#d84b64' : '#20a695'};border-radius:inherit;transform-origin:left;animation:sub-fill .7s ease-out both}
      .sub-expiry{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid #e8eef2;padding-bottom:18px;font-size:15px}.sub-expiry span{color:#536d7c}.sub-expiry strong{color:${expired ? '#b4233a' : '#172d3e'};font-weight:800}
      .sub-scan{text-align:center;background:#f7fafc;border:1px solid #e4ecf0;border-radius:22px;padding:20px 12px}.sub-scan h2{font-size:17px;margin:0 0 6px;font-weight:800}.sub-scan p{font-size:13px;color:#607888;margin:0 0 16px}
      .sub-card #qrcode{width:224px;max-width:100%;margin:auto;padding:12px;border-radius:16px;background:#fff;box-shadow:0 3px 16px #102e460a}.sub-card #qrcode img,.sub-card #qrcode canvas{max-width:100%;height:auto}
      .sub-actions{display:grid;gap:12px}.sub-action{display:flex;align-items:center;justify-content:center;gap:10px;min-height:54px;padding:14px 16px;border-radius:16px;font-size:17px;font-weight:800;text-decoration:none;transition:transform .18s ease,box-shadow .18s ease,background .18s ease}
      .sub-action:focus-visible{outline:3px solid #0891b2;outline-offset:4px}.sub-action:active{transform:scale(.98)}
      .sub-primary{background:linear-gradient(110deg,#0f766e,#0891b2);color:#fff;box-shadow:0 6px 16px #0f766e26}.sub-telegram{color:#14668b;border:1px solid #cbe4f1;background:#edf7fd}
      .sub-footer{text-align:center;padding-top:2px}.sub-footer p{color:#607888;font-size:13px;margin:0 0 12px}
      @media(hover:hover){.sub-action:hover{transform:translateY(-2px);box-shadow:0 7px 18px #15384d20}.sub-telegram:hover{background:#e0f1fb}}
      @media(max-width:360px){.sub-content{padding:16px}.sub-hero{padding:22px 18px}.sub-stat{padding:12px 9px}}
      @keyframes sub-enter{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
      @keyframes sub-fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
      @media(prefers-reduced-motion:reduce){.sub-card,.sub-meter span{animation:none}.sub-action{transition:none}.sub-action:hover,.sub-action:active{transform:none}}
    </style>
    <article class="sub-card" aria-label="Subscription details">
      <header class="sub-hero">
        <div class="sub-brand"><span class="sub-mark">${shield}</span><h1 style="font-family:MGHead,sans-serif">${e(safeName)}</h1></div>
        <p style="font-family:MGCard,sans-serif">Created with ❤️ by H2 Tunnel</p>
      </header>
      <div class="sub-content">
        <section aria-label="Data usage">
          <div class="sub-stats">
            <div class="sub-stat"><span>ဒေတာရရှိမှု</span><strong>${e(totalGB)}</strong></div>
            <div class="sub-stat remaining"><span>လက်ကျန်ဒေတာ</span><strong>${e(remainingGB)}</strong></div>
          </div>
          ${percentage !== null ? `<div class="sub-meter" role="meter" aria-label="Data remaining" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percentage.toFixed(1)}"><span style="width:${percentage}%"></span></div>` : ''}
        </section>
        <div class="sub-expiry"><span>သက်တမ်းကုန်ဆုံးရက်</span><strong>${e(formatDdMm(expireDate))}${expired ? ' · Expired' : ''}</strong></div>
        <section class="sub-scan" aria-label="Subscription QR code"><h2>Scan &amp; connect</h2><div id="qrcode"></div></section>
        <div class="sub-actions"><a href="happ://add/${e(happSubUrl)}" class="sub-action sub-primary">${arrow}Import to Happ</a></div>
        <footer class="sub-footer"><p>Updates, support &amp; our community</p><a href="https://t.me/H2Tunnel" target="_blank" rel="noopener noreferrer" class="sub-action sub-telegram">${telegram}Join Telegram<span class="sr-only"> (opens in a new tab)</span></a></footer>
      </div>
    </article>`
}

  app.post('/book/:link/verify', async (c) => {
    try {
      const link = c.req.param('link')
      const userAgent = c.req.header('User-Agent') || ''
      if (!hasValidHappKey(c)) return c.json({ error: 'Not Found' }, 404)
    const body = await c.req.json().catch(() => ({})) as { answer?: string; expected?: string }
    const answer = (body.answer || '').toLowerCase().trim()
    const expected = (body.expected || '').toLowerCase().trim()
    const valid = new Set(['cat', 'dog', 'bird'])
    if (!valid.has(answer)) return c.json({ error: 'Invalid answer' }, 400)
    if (expected && valid.has(expected) && answer !== expected) return c.json({ error: 'Wrong choice, try again' }, 400)

    const result = await fetchSubData(link, c.env.DB)
    if (!result) return c.json({ error: 'Verification failed' }, 404)

    if (result.hwid && result.hwid.trim() !== '') {
      const clientHwid = c.req.header('x-hwid') || ''
      if (clientHwid !== result.hwid) return c.json({ error: 'Device Not Allowed' }, 403)
    }
    if (result.os_limit && result.os_limit.trim() !== '') {
      const lock = result.os_limit.toLowerCase()
      const ua = userAgent.toLowerCase()
      let allowed = false
      if (lock === 'android' && ua.includes('android')) allowed = true
      else if (lock === 'ios' && (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ios'))) allowed = true
      else if (lock === 'windows' && ua.includes('windows')) allowed = true
      else if (lock === 'mac' && ua.includes('macintosh')) allowed = true
      if (!allowed) return c.json({ error: 'Device Not Allowed: ' + result.os_limit }, 403)
    }

    const { expire, subUserInfo } = await resolveSubscriptionInfo(c, result)
    let upload = 0, download = 0, total = 0
    if (subUserInfo) {
      const upM = subUserInfo.match(/upload=(\d+)/)
      const dlM = subUserInfo.match(/download=(\d+)/)
      const totM = subUserInfo.match(/total=(\d+)/)
      if (upM) upload = parseInt(upM[1])
      if (dlM) download = parseInt(dlM[1])
      if (totM) total = parseInt(totM[1])
    }
    const formatGB = (bytes: number) => (bytes / 1073741824).toFixed(2) + ' GB'
    const used = upload + download
    let remaining = total - used
    if (remaining < 0) remaining = 0
    const expireDate = expire === null ? 'Unavailable' : expire === 0 ? 'Never' : formatExpiryDate(expire)
    const expired = expire !== null && expire > 0 && expire < Math.floor(Date.now() / 1000)
    const hasUsageData = /total=\d+/.test(subUserInfo)
    const totalGB = hasUsageData ? formatGB(total) : '—'
    const remainingGB = hasUsageData ? formatGB(remaining) : '—'
    const safeName = (result.customer_name || '').replace(/[^a-zA-Z0-9_\- ]/g, '').trim() || 'H2-Proxy'
    const origin = publicOrigin(c)
    const subUrl = origin + '/book/' + link + new URL(c.req.url).search
    const happSubUrl = subUrl

    const cardHtml = buildDetailCardHtml(safeName, subUrl, happSubUrl, totalGB, remainingGB, expireDate, expired, remaining, total)
    return c.json({
      success: true,
      safeName,
      subUrl,
      happSubUrl,
      totalGB,
      remainingGB,
      expireDate,
      expired,
      remaining,
      subUserInfo,
      profileTitle: safeName,
      cardHtml,
      qr: {
        lib: 'https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js',
        fn: 'QRCode',
        el: 'qrcode',
        cfg: { text: subUrl, width: 200, height: 200, colorDark: '#0f172a', colorLight: '#ffffff', correctLevel: 1 },
      },
    })
  } catch (e: any) {
    console.error('verify error', e)
    return c.json({ error: e?.message || 'Internal error' }, 500)
  }
})

// Legacy /sub alias — keep for Happ and existing links (302 redirect for browsers, direct serve for VPN clients)
app.get('/sub/:link', async (c) => {
  const userAgent = c.req.header('User-Agent') || ''
  if (!hasValidHappKey(c)) {
    if (isVpnClient(userAgent) || !isBrowserClient(userAgent)) return c.text('Not Found', 404)
    return tourism404(c)
  }
  if (!isHappClient(userAgent)) {
    return c.redirect('/book/' + c.req.param('link') + new URL(c.req.url).search, 302)
  }
  try {
    const link = c.req.param('link')
    const result = await fetchSubData(link, c.env.DB)
    if (!result) return c.text('Not Found', 404)
    if (result.hwid && result.hwid.trim() !== '') {
      const clientHwid = c.req.header('x-hwid') || ''
      if (clientHwid !== result.hwid) return c.text('403 Forbidden: HWID mismatch.', 403)
    }
    if (result.os_limit && result.os_limit.trim() !== '') {
      const lock = result.os_limit.toLowerCase()
      const ua = userAgent.toLowerCase()
      let allowed = false
      if (lock === 'android' && ua.includes('android')) allowed = true
      else if (lock === 'ios' && (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ios'))) allowed = true
      else if (lock === 'windows' && ua.includes('windows')) allowed = true
      else if (lock === 'mac' && ua.includes('macintosh')) allowed = true
      if (!allowed) return c.text('403 Forbidden: Device signature mismatch.', 403)
    }
    const { subUserInfo } = await resolveSubscriptionInfo(c, result)
    c.header('Content-Type', 'text/plain; charset=utf-8')
    c.header('X-Robots-Tag', 'noindex, nofollow, noarchive')
    c.header('Cache-Control', 'private, no-store')
    const body = buildSubscriptionBody(result, subUserInfo)
    return deliverSubscription(c, userAgent, body)
  } catch (e: any) {
    console.error('sub subscription error', e)
    return c.text(e?.message || 'Internal error', 500)
  }
})
app.post('/sub/:link/verify', async (c) => {
  if (!hasValidHappKey(c)) return c.text('Not Found', 404)
  return c.redirect('/book/' + c.req.param('link') + '/verify' + new URL(c.req.url).search, 307)
})

export default app
