-- Debounce notifikasi Netwatch: status down/up harus bertahan
-- 3 menit berturut-turut sebelum notif FCM dikirim, supaya
-- modem yang flapping sesaat tidak membanjiri HP admin.
-- netwatch_pending_status/since = calon status baru yang sedang
-- ditunggu kestabilannya oleh Edge Function netwatch-sync.

alter table public.profiles
  add column if not exists netwatch_pending_status text,
  add column if not exists netwatch_pending_since timestamptz;
