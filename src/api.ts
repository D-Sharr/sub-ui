import { Hono } from 'hono'
import { Env, fetchUpstream } from './db'
import { authMiddleware } from './auth'
import { backupExpiryTimestamp, formatExpiryDate, resolveSubscriptionInfo } from './subscription'

export const apiApp = new Hono<{ Bindings: Env }>()

apiApp.use('/*', authMiddleware)

// --- CATEGORIES API (Regions with vless_format) ---

apiApp.get('/regions', async (c) => {
    const { results } = await c.env.DB.prepare('SELECT * FROM regions ORDER BY name ASC').all()
    return c.json(results)
})

apiApp.post('/regions', async (c) => {
    const body = await c.req.json()
    const id = crypto.randomUUID()
    await c.env.DB.prepare('INSERT INTO regions (id, name, vless_format) VALUES (?, ?, ?)').bind(id, body.name, body.vless_format || '').run()
    return c.json({ success: true, id })
})

apiApp.put('/regions/:id', async (c) => {
    const id = c.req.param('id')
    const body = await c.req.json()
    const oldRow = await c.env.DB.prepare('SELECT * FROM regions WHERE id = ?').bind(id).first() as { id: string; name: string; vless_format?: string } | null
    if (!oldRow) return c.json({ error: 'Region not found' }, 404)

    const oldName = oldRow.name
    const newName = (body.name || oldName).trim() || oldName
    const oldFormat = (oldRow.vless_format || '').trim()
    const newFormat = body.vless_format !== undefined ? (body.vless_format || '').trim() : oldFormat

    if (body.vless_format !== undefined) {
        await c.env.DB.prepare('UPDATE regions SET name = ?, vless_format = ? WHERE id = ?').bind(newName, newFormat, id).run()
    } else {
        await c.env.DB.prepare('UPDATE regions SET name = ? WHERE id = ?').bind(newName, id).run()
    }

    let regenerated = 0
    // If name changed, keep items joined to region
    if (newName !== oldName) {
        await c.env.DB.prepare('UPDATE items SET region = ? WHERE region = ?').bind(newName, oldName).run()
    }
    // If template changed and valid (httpupgrade only - reality never uses template), regenerate
    const templateChanged = newFormat !== oldFormat && newFormat && newFormat.includes('vless://') && !isRealityTemplate(newFormat)
    if (templateChanged) {
        const { results } = await c.env.DB.prepare('SELECT id, v2ray_key FROM items WHERE region = ?').bind(newName).all()
        const hasPlaceholder = /\{UUID\}/i.test(newFormat)
        for (const row of results as any[]) {
            const key = (row.v2ray_key || '').trim()
            if (isRealityVless(key)) continue // skip reality items - not use template for reality
            const m = key.match(/^vless:\/\/([^@]+)@/)
            const uuid = m ? m[1].trim() : ''
            if (!uuid) continue
            const newKey = hasPlaceholder ? newFormat.replace(/\{UUID\}/gi, uuid) : newFormat.replace(/^vless:\/\/[^@]+@/, `vless://${uuid}@`)
            if (newKey !== key) {
                await c.env.DB.prepare('UPDATE items SET v2ray_key = ? WHERE id = ?').bind(newKey, row.id).run()
                regenerated++
            }
        }
    }

    return c.json({ success: true, regenerated })
})

apiApp.delete('/regions/:id', async (c) => {
    const id = c.req.param('id')
    await c.env.DB.prepare('DELETE FROM regions WHERE id = ?').bind(id).run()
    return c.json({ success: true })
})

// --- PROXY URLS API (redirect/front proxy base URLs for copy-link) ---

function normalizeProxyUrl(input: unknown): string | null {
    if (typeof input !== 'string') return null
    let u = input.trim().replace(/\/+$/, '')
    if (!u) return null
    if (!/^https?:\/\//i.test(u)) return null
    try {
        const parsed = new URL(u)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
        return parsed.origin + (parsed.pathname !== '/' ? parsed.pathname.replace(/\/+$/, '') : '')
    } catch (_e) {
        return null
    }
}

async function ensureProxyUrlsTable(DB: D1Database) {
    await DB.prepare(`CREATE TABLE IF NOT EXISTS proxy_urls (
        id TEXT PRIMARY KEY,
        url TEXT UNIQUE NOT NULL,
        label TEXT DEFAULT '',
        created_at INTEGER DEFAULT (strftime('%s','now'))
    )`).run()
}

apiApp.get('/proxy-urls', async (c) => {
    await ensureProxyUrlsTable(c.env.DB)
    const { results } = await c.env.DB.prepare('SELECT * FROM proxy_urls ORDER BY created_at ASC').all()
    return c.json(results)
})

apiApp.post('/proxy-urls', async (c) => {
    await ensureProxyUrlsTable(c.env.DB)
    const body = await c.req.json().catch(() => ({})) as { url?: string; label?: string }
    const url = normalizeProxyUrl(body.url)
    if (!url) return c.json({ error: 'Valid http(s) URL is required' }, 400)
    const label = typeof body.label === 'string' ? body.label.trim().slice(0, 80) : ''
    const id = crypto.randomUUID()
    try {
        await c.env.DB.prepare('INSERT INTO proxy_urls (id, url, label) VALUES (?, ?, ?)').bind(id, url, label).run()
    } catch (e: any) {
        const msg = String(e?.message || e || '')
        if (/UNIQUE constraint|already exists/i.test(msg)) return c.json({ error: 'URL already exists' }, 400)
        return c.json({ error: 'Failed to save URL: ' + msg }, 500)
    }
    return c.json({ success: true, id })
})

apiApp.delete('/proxy-urls/:id', async (c) => {
    await ensureProxyUrlsTable(c.env.DB)
    const id = c.req.param('id')
    await c.env.DB.prepare('DELETE FROM proxy_urls WHERE id = ?').bind(id).run()
    return c.json({ success: true })
})

// --- GENERATE VLESS KEYS FROM SUBSCRIPTION ---

function isRealityVless(line: string): boolean {
    const l = line.toLowerCase()
    return l.includes('security=reality') || l.includes('pbk=')
}
function isRealityTemplate(t: string): boolean {
    return isRealityVless(t)
}

function decodeSubscription(raw: string): string {
    const trimmed = raw.trim()
    if (!trimmed) return ''
    // If raw already contains vless:// lines, treat as plain
    if (trimmed.includes('vless://')) return trimmed
    // Try base64 decode (handle URL-safe + padding)
    try {
        let b64 = trimmed.replace(/-/g, '+').replace(/_/g, '/')
        while (b64.length % 4 !== 0) b64 += '='
        const decoded = atob(b64)
        if (decoded.includes('vless://')) return decoded
        return decoded
    } catch (_e) {
        return trimmed
    }
}

apiApp.post('/generate-keys', async (c) => {
    const body = await c.req.json()
    const { region, subscription_link } = body as { region?: string; subscription_link?: string }
    if (!region || !subscription_link) {
        return c.json({ error: 'region and subscription_link are required' }, 400)
    }
    const regionRow = await c.env.DB.prepare('SELECT * FROM regions WHERE name = ?').bind(region).first() as { id: string; name: string; vless_format?: string } | null
    if (!regionRow) {
        return c.json({ error: `Region "${region}" not found` }, 400)
    }
    const template = (regionRow.vless_format || '').trim()

    // Fetch subscription first (Workers fetch has no CORS) - needed to determine reality vs httpupgrade
    let raw: string
    try {
        const res = await fetchUpstream(c, subscription_link)
        if (!res) return c.json({ error: 'Failed to fetch subscription: network error (unreachable)' }, 400)
        if (!res.ok) return c.json({ error: `Failed to fetch subscription: ${res.status} ${res.statusText}. If this is 403, the panel blocks datacenter IPs — redeploy the front proxy (adds /upstream-relay) or paste keys manually.` }, 400)
        raw = await res.text()
    } catch (e: any) {
        return c.json({ error: `Failed to fetch subscription: ${e?.message || e}` }, 400)
    }

    const decoded = decodeSubscription(raw)
    const lines = decoded.split('\n').map((l: string) => l.trim()).filter((l: string) => l.startsWith('vless://'))
    if (lines.length === 0) {
        return c.json({ error: 'No vless:// entries found in subscription response' }, 400)
    }

    const realityLines = lines.filter(isRealityVless)
    const httpLines = lines.filter(l => !isRealityVless(l))

    // Split/Mixed case: handle both types separately
    if (realityLines.length > 0 && httpLines.length > 0) {
        if (!template || !template.includes('vless://')) {
            return c.json({ error: `Region "${region}" has no VLESS format template for httpupgrade part. Set it in Categories → Regions (reality part needs no template).` }, 400)
        }
        if (isRealityTemplate(template)) {
            return c.json({ error: `Region "${region}" template is reality-type (security=reality/pbk). For split subscriptions, template must be httpupgrade-type.` }, 400)
        }
        // httpupgrade part: UUID-based via template
        const seenHttp = new Set<string>()
        const httpUuids: string[] = []
        for (const line of httpLines) {
            const m = line.match(/^vless:\/\/([^@]+)@/)
            const uuid = m ? m[1].trim() : ''
            if (uuid && !seenHttp.has(uuid)) { seenHttp.add(uuid); httpUuids.push(uuid) }
        }
        if (httpUuids.length === 0) {
            return c.json({ error: 'Could not extract UUIDs from httpupgrade entries' }, 400)
        }
        const hasPlaceholder = /\{UUID\}/i.test(template)
        const httpKeys = httpUuids.map(uuid => hasPlaceholder ? template.replace(/\{UUID\}/gi, uuid) : template.replace(/^vless:\/\/[^@]+@/, `vless://${uuid}@`))
        // reality part: direct full URIs deduped
        const seenReal = new Set<string>()
        const realityKeys: string[] = []
        for (const line of realityLines) {
            if (!seenReal.has(line)) { seenReal.add(line); realityKeys.push(line) }
        }
        const keys = [...httpKeys, ...realityKeys]
        return c.json({ success: true, count: keys.length, keys, joined: keys.join('\n'), mode: 'split', httpCount: httpKeys.length, realityCount: realityKeys.length })
    }

    // Reality-only: direct, no template needed (not use template for reality)
    if (realityLines.length > 0) {
        const seen = new Set<string>()
        const keys: string[] = []
        for (const line of realityLines) {
            if (!seen.has(line)) { seen.add(line); keys.push(line) }
        }
        return c.json({ success: true, count: keys.length, keys, joined: keys.join('\n'), mode: 'reality-direct', realityCount: keys.length })
    }

    // HTTPUpgrade-only: require template
    if (!template) {
        return c.json({ error: `Region "${region}" has no VLESS format template. Set it in Categories → Regions.` }, 400)
    }
    if (!template.includes('vless://')) {
        return c.json({ error: 'VLESS format template must contain vless://' }, 400)
    }
    if (isRealityTemplate(template)) {
        return c.json({ error: `Region "${region}" template is reality-type. For httpupgrade subscriptions, use httpupgrade template (type=httpupgrade).` }, 400)
    }
    const seen = new Set<string>()
    const uuids: string[] = []
    for (const line of httpLines) {
        const m = line.match(/^vless:\/\/([^@]+)@/)
        const uuid = m ? m[1].trim() : ''
        if (uuid && !seen.has(uuid)) { seen.add(uuid); uuids.push(uuid) }
    }
    if (uuids.length === 0) {
        return c.json({ error: 'Could not extract UUIDs from vless:// entries' }, 400)
    }
    const hasPlaceholder = /\{UUID\}/i.test(template)
    const keys = uuids.map((uuid) => hasPlaceholder ? template.replace(/\{UUID\}/gi, uuid) : template.replace(/^vless:\/\/[^@]+@/, `vless://${uuid}@`))
    return c.json({ success: true, count: keys.length, keys, joined: keys.join('\n'), mode: 'httpupgrade-template', httpCount: keys.length })
})

// --- ITEMS API ---

apiApp.get('/items', async (c) => {
    const { results } = await c.env.DB.prepare(`
        SELECT i.*, s.id as sale_id 
        FROM items i 
        LEFT JOIN sales s ON i.id = s.item_id 
        ORDER BY i.id DESC
    `).all()
    return c.json(results)
})

apiApp.post('/items', async (c) => {
    const body = await c.req.json()
    const { region, v2ray_key, subscription_link, custom_header, os_limit } = body

    // Custom ID generation: Region + Increment (Region categories only)
    const safeRegion = (region || 'UNKNOWN').toUpperCase().replace(/[^A-Z0-9]/g, '')
    const { count } = await c.env.DB.prepare(
        'SELECT COUNT(*) as count FROM items WHERE region = ?'
    ).bind(region).first() as { count: number }

    const id = `${safeRegion}${count + 1}`

    await c.env.DB.prepare(
        'INSERT INTO items (id, region, v2ray_key, subscription_link, custom_header, os_limit) VALUES (?, ?, ?, ?, ?, ?)'
    )
        .bind(id, region, v2ray_key, subscription_link || '', custom_header || '', os_limit || '')
        .run()

    return c.json({ success: true, id })
})

apiApp.put('/items/:id', async (c) => {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { region, v2ray_key, subscription_link, custom_header, os_limit } = body
    await c.env.DB.prepare(
        'UPDATE items SET region = ?, v2ray_key = ?, subscription_link = ?, custom_header = ?, os_limit = ? WHERE id = ?'
    )
        .bind(region, v2ray_key, subscription_link || '', custom_header || '', os_limit || '', id)
        .run()

    return c.json({ success: true })
})

apiApp.get('/items/:id/expire', async (c) => {
    const id = c.req.param('id')
    const row = await c.env.DB.prepare('SELECT subscription_link, custom_header FROM items WHERE id = ?').bind(id)
        .first<{ subscription_link: string | null; custom_header: string | null }>()
    if (!row) return c.json({ error: 'Item not found' }, 404)

    const { expire } = await resolveSubscriptionInfo(c, row)
    c.header('Cache-Control', 'private, no-store')
    return c.json({ expire, expireDate: expire ? formatExpiryDate(expire) : null })
})

apiApp.delete('/items/:id', async (c) => {
    const id = c.req.param('id')
    await c.env.DB.prepare('DELETE FROM items WHERE id = ?').bind(id).run()
    return c.json({ success: true })
})

// --- SALES API ---

apiApp.get('/sales', async (c) => {
    const { results } = await c.env.DB.prepare(`
    SELECT s.*, i.region 
    FROM sales s 
    LEFT JOIN items i ON s.item_id = i.id 
    ORDER BY s.id DESC
            `).all<{ expire_date: string | null }>()
    return c.json(results.map(sale => {
        const backup = backupExpiryTimestamp(sale.expire_date)
        return { ...sale, expire_date: backup === null ? null : formatExpiryDate(backup) }
    }))
})

// Happ only decrypts with its embedded keys — the ?key= ID must be one of these.
const HAPPS_BUILTIN_KEY_IDS = new Set([
    'key01', 'key02', 'key03', 'key04', 'key05',
    'key06', 'key07', 'key08', 'key09', 'key10',
])

apiApp.get('/subscription-settings', (c) => {
    const keyId = (c.env.HAPP_ENCRYPTION_KEY_ID || 'key01').trim()
    const happKeyId = HAPPS_BUILTIN_KEY_IDS.has(keyId) ? keyId : ''
    return c.json({ happKeyId })
})

apiApp.post('/sales', async (c) => {
    const body = await c.req.json()
    const { customer_name, item_id, start_date, expire_date, hwid, announce, announce_url, profile_lock, hide_servers } = body
    const id = crypto.randomUUID()
    const generated_sub_link = crypto.randomUUID()

    await c.env.DB.prepare(
        'INSERT INTO sales (id, customer_name, item_id, start_date, expire_date, generated_sub_link, hwid, announce, announce_url, profile_lock, hide_servers) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
        .bind(id, customer_name, item_id, start_date, expire_date || null, generated_sub_link, hwid || '', announce || '', announce_url || '', profile_lock || '', hide_servers ? 1 : 0)
        .run()

    return c.json({ success: true, id, generated_sub_link })
})

apiApp.put('/sales/:id', async (c) => {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { customer_name, item_id, start_date, expire_date, hwid, announce, announce_url, profile_lock, hide_servers } = body
    await c.env.DB.prepare(
        'UPDATE sales SET customer_name = ?, item_id = ?, start_date = ?, expire_date = ?, hwid = ?, announce = ?, announce_url = ?, profile_lock = ?, hide_servers = ? WHERE id = ?'
      )
        .bind(customer_name, item_id, start_date, expire_date || null, hwid || '', announce || '', announce_url || '', profile_lock || '', hide_servers ? 1 : 0, id)
        .run()
    return c.json({ success: true })
})

apiApp.post('/sales/:id/rotate', async (c) => {
    // Seizure response: issue a fresh subscription UUID for this sale.
    // The old link dies immediately (unknown UUIDs render tourism 404).
    const id = c.req.param('id')
    const row = await c.env.DB.prepare('SELECT id FROM sales WHERE id = ?').bind(id).first() as { id: string } | null
    if (!row) return c.json({ error: 'Sale not found' }, 404)
    const generated_sub_link = crypto.randomUUID()
    await c.env.DB.prepare('UPDATE sales SET generated_sub_link = ? WHERE id = ?').bind(generated_sub_link, id).run()
    return c.json({ success: true, id, generated_sub_link })
})

apiApp.delete('/sales/:id', async (c) => {
    const id = c.req.param('id')
    await c.env.DB.prepare('DELETE FROM sales WHERE id = ?').bind(id).run()
    return c.json({ success: true })
})
