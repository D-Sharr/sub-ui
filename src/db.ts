export interface Env {
    DB: D1Database;
    PROXY_SECRET?: string;
    HAPP_ENCRYPTION_KEY_ID?: string;
}

export async function hashPassword(password: string): Promise<string> {
    const msgBuffer = new TextEncoder().encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Upstream subscription fetch with egress fallback. Some panels block
// Cloudflare Workers egress IPs (403), so on failure retry through our own
// front proxy's /upstream-relay (Deno Deploy/Vercel egress), gated by
// x-proxy-secret. Returns the last Response (may be !ok) or null on network
// failure at every hop.
export async function fetchUpstream(c: any, url: string, userAgent = 'v2ray', timeoutMs = 4000): Promise<Response | null> {
    const attempts: { url: string, headers: Record<string, string>, timeout: number }[] = [
        { url, headers: { 'User-Agent': userAgent }, timeout: timeoutMs },
    ]
    const fwd = ((c.req.header('x-forwarded-host') || '') as string).split(',')[0].trim()
    if (fwd && c.env.PROXY_SECRET) {
        attempts.push({
            url: 'https://' + fwd + '/upstream-relay?url=' + encodeURIComponent(url),
            headers: { 'User-Agent': userAgent, 'x-proxy-secret': c.env.PROXY_SECRET },
            timeout: timeoutMs + 4000,
        })
    }
    let last: Response | null = null
    for (const attempt of attempts) {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), attempt.timeout)
        try {
            const res = await fetch(attempt.url, { headers: attempt.headers, redirect: 'follow', signal: controller.signal, cf: { cacheTtl: 0 } as any })
            if (res.ok) {
                clearTimeout(timer)
                return res
            }
            last = res
        } catch (_e) {
        } finally {
            clearTimeout(timer)
        }
    }
    return last
}
