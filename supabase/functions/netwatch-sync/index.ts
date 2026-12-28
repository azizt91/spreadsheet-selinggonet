import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

// Netwatch sync — menerima status Up/Down pelanggan dari agen sync
// di CasaOS Tegal (yang membaca Netwatch MikroTik Pemalang via
// ZeroTier), lalu menulisnya ke profiles per ip_static_pppoe.
//
// Keamanan:
//  - Wajib header `x-sync-secret` yang sama dengan Edge Function
//    secret NETWATCH_SYNC_SECRET. Tanpa itu ditolak 401.
//  - Secret tidak pernah ada di kode ini, di repo, atau di browser.
//    Nilai yang sama disimpan agen CasaOS di file env lokalnya.
//  - Hanya kolom netwatch_* yang ditulis, hanya untuk IP yang
//    cocok dengan profiles.ip_static_pppoe pelanggan (role USER).
//
// Body: { "items": [ { "ip": "10.10.10.16", "status": "up",
//                      "since": "2026-12-28T08:00:00Z" }, ... ] }
// `since` opsional (ISO 8601). Balasan: { ok, updated, skipped }

function jsonResponse(data: unknown, status: number) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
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

  const now = new Date().toISOString()
  let updated = 0
  let skipped = 0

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

    const { data, error } = await supabase
      .from('profiles')
      .update({
        netwatch_status: status,
        netwatch_since: since,
        netwatch_updated_at: now,
      })
      .eq('ip_static_pppoe', ip)
      .eq('role', 'USER')
      .select('id')

    if (error) {
      return jsonResponse({ ok: false, error: error.message, updated }, 500)
    }
    if (data && data.length > 0) updated += data.length
    else skipped++
  }

  return jsonResponse({ ok: true, updated, skipped }, 200)
})
