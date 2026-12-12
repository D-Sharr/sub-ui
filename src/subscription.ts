import type { Context } from 'hono'
import { Env, fetchUpstream } from './db'

interface SubscriptionItem {
  subscription_link: string | null
  custom_header: string | null
  expire_date?: string | null
}

const YANGON_OFFSET_SECONDS = 6.5 * 3600
const LAST_YANGON_SECOND_OF_9999 = Date.parse('9999-12-31T23:59:59+06:30') / 1000
const EXPIRY_FIELD = /^expire\s*=/i

export function formatExpiryDate(expire: number): string {
  return new Date((expire + YANGON_OFFSET_SECONDS) * 1000).toISOString().slice(0, 10)
}

export function backupExpiryTimestamp(value: string | null | undefined): number | null {
  const date = typeof value === 'string' ? value.trim() : ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const expire = Date.parse(`${date}T23:59:59+06:30`) / 1000
  return expire > 0 && formatExpiryDate(expire) === date ? expire : null
}

function readExpiry(userInfo: string): number | null {
  const field = userInfo.split(';').find(part => EXPIRY_FIELD.test(part.trim()))
  const match = field?.trim().match(/^expire\s*=\s*(\d+)$/i)
  if (!match) return null
  const expire = Number(match[1])
  return expire <= LAST_YANGON_SECOND_OF_9999 ? expire : null
}

export async function resolveSubscriptionInfo(c: Context<{ Bindings: Env }>, item: SubscriptionItem) {
  const link = item.subscription_link?.trim() || ''
  const upstream = /^https?:\/\//i.test(link) ? await fetchUpstream(c, link, 'v2ray', 1500) : null
  const upstreamInfo = upstream?.headers.get('Subscription-Userinfo') || ''
  const customInfo = item.custom_header?.trim() || ''
  // The item editor uses custom expire=0 when its date input is blank.
  const customExpiry = readExpiry(customInfo) || null
  const upstreamExpiry = upstream?.ok ? readExpiry(upstreamInfo) : null
  const expire = upstreamExpiry ?? customExpiry ?? backupExpiryTimestamp(item.expire_date)

  const fields = (customInfo || upstreamInfo).split(';').map(field => field.trim())
    .filter(field => field && !EXPIRY_FIELD.test(field))
  if (expire !== null) fields.push(`expire=${expire}`)
  return { expire, subUserInfo: fields.join('; ') }
}
