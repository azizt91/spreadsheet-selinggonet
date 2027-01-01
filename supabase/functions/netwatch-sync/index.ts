import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

// Netwatch sync — menerima status Up/Down pelanggan dari agen sync
// di CasaOS Tegal (yang membaca Netwatch MikroTik Pemalang via
// ZeroTier), lalu menulisnya ke profiles per ip_static_pppoe.
// Kalau status pelanggan berubah (up->down atau down->up), kirim
// push notification Firebase (FCM) ke perangkat admin yang tokennya
// ada di tabel device_tokens.
//
// Keamanan:
//  - Wajib header `x-sync-secret` yang sama dengan Edge Function
//    secret NETWATCH_SYNC_SECRET. Tanpa itu ditolak 401.
//  - Service account Firebase hanya dari Edge Function secret
//    FCM_SERVICE_ACCOUNT (isi file JSON dari Firebase Console).
//    Tidak pernah ada di kode ini, di repo, atau di browser.
//  - Hanya kolom netwatch_* yang ditulis, hanya untuk IP yang
//    cocok dengan profiles.ip_static_pppoe pelanggan (role USER).
//
// Anti-spam: notif per pelanggan paling cepat 10 menit sekali.
// Debounce: status baru harus bertahan 3 menit berturut-turut
// sebelum dinotifkan, supaya modem yang flapping sesaat (ping
// hilang semenit lalu nyala lagi) tidak membanjiri HP admin.
// Status pertama yang pernah tercatat tidak dinotifkan.
//
// Body: { "items": [ { "ip": "10.10.10.16", "status": "up",
//                      "since": "2026-12-28T08:00:00Z" }, ... ] }
// `since` opsional (ISO 8601).
// Balasan: { ok, updated, skipped, notified }

const NOTIFY_COOLDOWN_MS = 10 * 60 * 1000
const DEBOUNCE_MS = 3 * 60 * 1000

function jsonResponse(data: unknown, status: number) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function base64Url(data: string | ArrayBuffer): string {
  const bytes = typeof data === 'string'
    ? new TextEncoder().encode(data)
    : new Uint8Array(data)
  let binary = ''
  bytes.forEach((b) => binary += String.fromCharCode(b))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// Tukar service account Firebase jadi OAuth2 access token untuk FCM v1.
async function fcmAccessToken(sa: {
  client_email: string
  private_key: string
}): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000)
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = base64Url(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: nowSec,
    exp: nowSec + 3600,
  }))
  const unsigned = `${header}.${claims}`

  const pem = sa.private_key
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\s/g, '')
  const keyBytes = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0))
  const key = await crypto.subtle.importKey(
    'pkcs8',
    keyBytes,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned),
  )
  const jwt = `${unsigned}.${base64Url(signature)}`

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  })
  const data = await res.json()
  if (!res.ok || !data.access_token) {
    throw new Error(`FCM auth gagal: ${res.status}`)
  }
  return data.access_token as string
}

type Transition = { name: string; ip: string; status: 'up' | 'down'; sinceText: string }

// deno-lint-ignore no-explicit-any
async function sendFcm(supabase: any, transitions: Transition[]): Promise<number> {
  const raw = Deno.env.get('FCM_SERVICE_ACCOUNT')
  if (!raw || transitions.length === 0) return 0
  let sa: { project_id: string; client_email: string; private_key: string }
  try {
    sa = JSON.parse(raw)
  } catch {
    console.error('FCM_SERVICE_ACCOUNT bukan JSON valid')
    return 0
  }

  const { data: tokens } = await supabase
    .from('device_tokens')
    .select('token')
  if (!tokens || tokens.length === 0) return 0

  const accessToken = await fcmAccessToken(sa)
  let sent = 0
  for (const t of transitions) {
    const title = t.status === 'down' ? '🔴 Pelanggan Down' : '🟢 Pelanggan Up Lagi'
    const bodyText = t.status === 'down'
      ? `${t.name} (${t.ip}) tidak terhubung sejak ${t.sinceText}`
      : `${t.name} (${t.ip}) sudah terhubung lagi sejak ${t.sinceText}`
    for (const row of tokens) {
      const res = await fetch(
        `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token: row.token,
              notification: { title, body: bodyText },
              android: {
                priority: 'high',
                notification: { channel_id: 'netwatch' },
              },
              data: { type: 'netwatch', ip: t.ip, status: t.status },
            },
          }),
        },
      )
      if (res.ok) {
        sent++
      } else if (res.status === 404) {
        // Token sudah tidak berlaku (aplikasi dihapus/ganti HP).
        await supabase.from('device_tokens').delete().eq('token', row.token)
      } else {
        console.error(`FCM kirim gagal: ${res.status}`)
      }
    }
  }
  return sent
}

serve(async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'method not allowed' }, 405)
  }

  const secret = Deno.env.get('NETWATCH_SYNC_SECRET')
  if (!secret) {
    return jsonResponse({ ok: false, error: 'sync secret not configured' }, 500)
  }
  if (req.headers.get('x-sync-secret') !== secret) {
    return jsonResponse({ ok: false, error: 'unauthorized' }, 401)
  }

  let body: { items?: unknown }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ ok: false, error: 'invalid json' }, 400)
  }
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 500) {
    return jsonResponse({ ok: false, error: 'items must be a non-empty array (max 500)' }, 400)
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const now = new Date()
  const nowIso = now.toISOString()
  let updated = 0
  let skipped = 0
  const transitions: Transition[] = []

  for (const raw of body.items) {
    const item = raw as { ip?: unknown; status?: unknown; since?: unknown }
    const ip = typeof item.ip === 'string' ? item.ip.trim() : ''
    const status = item.status === 'up' || item.status === 'down' ? item.status : null
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip) || !status) {
      skipped++
      continue
    }
    const since = typeof item.since === 'string' && !isNaN(Date.parse(item.since))
      ? new Date(item.since).toISOString()
      : null

    // Baca status lama dulu untuk mendeteksi perubahan down/up.
    const { data: existing } = await supabase
      .from('profiles')
      .select('id, full_name, netwatch_status, netwatch_notified_status, netwatch_notified_at, netwatch_pending_status, netwatch_pending_since')
      .eq('ip_static_pppoe', ip)
      .eq('role', 'USER')

    const { data, error } = await supabase
      .from('profiles')
      .update({
        netwatch_status: status,
        netwatch_since: since,
        netwatch_updated_at: nowIso,
      })
      .eq('ip_static_pppoe', ip)
      .eq('role', 'USER')
      .select('id')

    if (error) {
      return jsonResponse({ ok: false, error: error.message, updated }, 500)
    }
    if (data && data.length > 0) updated += data.length
    else skipped++

    for (const profile of existing || []) {
      const old = profile.netwatch_status as string | null
      // Status terkonfirmasi terakhir yang sudah dinotifkan/dianggap
      // stabil. Belum pernah ada -> pakai status lama, tanpa notif.
      const confirmed = (profile.netwatch_notified_status as string | null) || old
      if (!confirmed) continue
      if (status === confirmed) {
        // Kembali ke status stabil: batalkan calon perubahan.
        if (profile.netwatch_pending_status) {
          await supabase
            .from('profiles')
            .update({
              netwatch_notified_status: confirmed,
              netwatch_pending_status: null,
              netwatch_pending_since: null,
            })
            .eq('id', profile.id)
        }
        continue
      }
      // Calon status baru: tunggu bertahan DEBOUNCE_MS dulu.
      const pendingSince = profile.netwatch_pending_status === status &&
          profile.netwatch_pending_since
        ? new Date(profile.netwatch_pending_since).getTime()
        : null
      if (pendingSince === null) {
        await supabase
          .from('profiles')
          .update({
            netwatch_notified_status: confirmed,
            netwatch_pending_status: status,
            netwatch_pending_since: nowIso,
          })
          .eq('id', profile.id)
        continue
      }
      if (now.getTime() - pendingSince < DEBOUNCE_MS) continue
      const lastNotified = profile.netwatch_notified_at
        ? new Date(profile.netwatch_notified_at).getTime()
        : 0
      if (now.getTime() - lastNotified < NOTIFY_COOLDOWN_MS) continue
      transitions.push({
        name: profile.full_name || ip,
        ip,
        status,
        // Jam pertama kali status baru terdeteksi (awal debounce),
        // ditampilkan WIB supaya admin tahu kejadian sebenarnya
        // walau notifnya terkirim 3 menit kemudian.
        sinceText: new Date(pendingSince).toLocaleTimeString('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
        }) + ' WIB',
      })
      await supabase
        .from('profiles')
        .update({
          netwatch_notified_status: status,
          netwatch_notified_at: nowIso,
          netwatch_pending_status: null,
          netwatch_pending_since: null,
        })
        .eq('id', profile.id)
    }
  }

  let notified = 0
  try {
    notified = await sendFcm(supabase, transitions)
  } catch (e) {
    console.error('FCM error:', e)
  }

  return jsonResponse({ ok: true, updated, skipped, notified }, 200)
})
