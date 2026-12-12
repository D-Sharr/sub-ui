import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { Env, hashPassword } from './db'

export const authApp = new Hono<{ Bindings: Env }>()

export const authMiddleware = async (c: any, next: any) => {
    const session = getCookie(c, 'auth_session')
    if (session === 'valid_admin') {
        await next()
    } else {
        return c.json({ error: 'Unauthorized' }, 401)
    }
}

export const adminUiMiddleware = async (c: any, next: any) => {
    const session = getCookie(c, 'auth_session')
    if (session === 'valid_admin') {
        await next()
    } else {
        return c.redirect('/login')
    }
}

authApp.post('/login', async (c) => {
    const body = await c.req.json().catch(() => null)
    if (!body || typeof body.username !== 'string' || typeof body.password !== 'string') {
        return c.json({ error: 'Invalid input' }, 400)
    }

    const hashedPw = await hashPassword(body.password)

    const admin = await c.env.DB.prepare('SELECT * FROM admins WHERE username = ? AND password_hash = ?')
        .bind(body.username, hashedPw)
        .first()

    if (admin) {
        setCookie(c, 'auth_session', 'valid_admin', {
            httpOnly: true,
            secure: true,
            sameSite: 'Strict',
            maxAge: 60 * 60 * 24 * 7,
            path: '/'
        })
        return c.json({ success: true })
    } else {
        return c.json({ error: 'Invalid credentials' }, 401)
    }
})

authApp.post('/logout', (c) => {
    deleteCookie(c, 'auth_session', { path: '/' })
    return c.json({ success: true })
})
