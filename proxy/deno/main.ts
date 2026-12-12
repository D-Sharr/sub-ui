const UPSTREAM = Deno.env.get('UPSTREAM') || 'https://h2-xray.2026mahninsi.workers.dev'
const PRIMARY_DOMAIN = (Deno.env.get('PRIMARY_DOMAIN') || '').toLowerCase()

const HOP_HEADERS = new Set([
  'host',
  'content-length',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'x-proxy-secret',
])

const FAKE_404_HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Page not found | MyanmarGuide</title></head><body style="font-family:sans-serif;text-align:center;padding:48px;color:#1f2937"><h1>Page not found</h1><p>The guide you are looking for has moved or never existed.</p><a href="/">Back to MyanmarGuide</a></body></html>`

function isAllowedPath(pathname: string): boolean {
  if (pathname === '/') return true
  if (pathname === '/robots.txt' || pathname === '/sitemap.xml' || pathname === '/favicon.ico') return true
  if (pathname.startsWith('/book/') || pathname.startsWith('/sub/')) return true
  return false
}

Deno.serve(async (req: Request) => {
  const incoming = new URL(req.url)
  const host = incoming.host.toLowerCase()
  const pathname = incoming.pathname

  // Secret-gated upstream fetch relay: the worker retries panel fetches here
  // when the panel blocks Cloudflare egress (403). Deno Deploy egress differs.
  if (pathname === '/upstream-relay') {
    const relaySecret = Deno.env.get('PROXY_SECRET')
    if (!relaySecret || req.headers.get('x-proxy-secret') !== relaySecret) {
      return new Response(FAKE_404_HTML, {
        status: 404,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
      })
    }
    const target = incoming.searchParams.get('url') || ''
    if (!/^https:\/\//i.test(target)) return new Response('bad url', { status: 400 })
    try {
      const upstream = await fetch(target, { headers: { 'User-Agent': req.headers.get('x-relay-ua') || 'v2ray' }, redirect: 'follow' })
      const relayHeaders = new Headers()
      for (const h of ['content-type', 'subscription-userinfo', 'profile-title', 'profile-update-interval', 'profile-web-page-url']) {
        const v = upstream.headers.get(h)
        if (v) relayHeaders.set(h, v)
      }
      relayHeaders.set('Cache-Control', 'private, no-store')
      return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: relayHeaders })
    } catch (_e) {
      return new Response('relay fetch failed', { status: 502 })
    }
  }

  if (PRIMARY_DOMAIN && host.endsWith('.deno.net')) {
    return Response.redirect('https://' + PRIMARY_DOMAIN + pathname + incoming.search, 302)
  }

  if (!isAllowedPath(pathname)) {
    return new Response(FAKE_404_HTML, {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
    })
  }

  const target = UPSTREAM + pathname + incoming.search

  const headers = new Headers()
  req.headers.forEach((value, key) => {
    if (!HOP_HEADERS.has(key.toLowerCase())) headers.set(key, value)
  })
  headers.set('x-forwarded-host', incoming.host)
  // Force uncompressed upstream: browsers now offer zstd, which some Deno
  // versions can't transparently decompress. If fetch leaves zstd/br bytes
  // in res.body while we strip content-encoding below, browsers render the
  // raw bytes as binary mojibake on /book/. identity avoids the mismatch.
  headers.set('accept-encoding', 'identity')
  const secret = Deno.env.get('PROXY_SECRET')
  if (secret) headers.set('x-proxy-secret', secret)

  const init: RequestInit = {
    method: req.method,
    headers,
    redirect: 'manual',
  }
  if (!['GET', 'HEAD'].includes(req.method)) {
    init.body = await req.arrayBuffer()
  }

  try {
    const res = await fetch(target, init)
    const resHeaders = new Headers()
    res.headers.forEach((value, key) => {
      const k = key.toLowerCase()
      if (k === 'content-length' || k === 'transfer-encoding') return
      // Deno's fetch transparently decompresses gzip/br upstream bodies, so
      // the upstream content-encoding no longer describes res.body.
      // Forwarding it sends `content-encoding: br` with a plain-text body,
      // which strict VPN-client HTTP stacks fail to decode. Always strip it.
      if (k === 'content-encoding') return
      if (k === 'x-proxy-secret' || k === 'cf-ray' || k === 'cf-cache-status') return
      resHeaders.set(key, value)
    })
    if (pathname.startsWith('/book/') || pathname.startsWith('/sub/')) {
      resHeaders.set('X-Robots-Tag', 'noindex, nofollow, noarchive')
    }
    if (pathname === '/' && res.ok) {
      resHeaders.set('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
    }
    resHeaders.set('Referrer-Policy', 'no-referrer')
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: resHeaders })
  } catch (_e) {
    return new Response(FAKE_404_HTML, {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
    })
  }
})
