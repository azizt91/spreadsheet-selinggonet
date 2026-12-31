-- Push notification Firebase (FCM) untuk admin Selinggonet:
-- notif saat pelanggan down / up lagi menurut Netwatch MikroTik.
-- Token perangkat admin disimpan APK ke tabel device_tokens;
-- Edge Function netwatch-sync mengirim notifnya saat status berubah.

CREATE TABLE IF NOT EXISTS public.device_tokens (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid NOT NULL,
    token text NOT NULL UNIQUE,
    platform text DEFAULT 'android',
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;

-- Pengguna hanya boleh mengelola token perangkatnya sendiri.
-- Edge Function memakai service role (melewati RLS) untuk membaca
-- token admin dan menghapus token yang sudah tidak berlaku.
DROP POLICY IF EXISTS "device_tokens_own" ON public.device_tokens;
CREATE POLICY "device_tokens_own" ON public.device_tokens
    FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Anti-spam notif: status terakhir yang sudah dinotifkan + waktunya,
-- supaya modem yang naik-turun (flapping) tidak membanjiri HP admin.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS netwatch_notified_status text,
  ADD COLUMN IF NOT EXISTS netwatch_notified_at timestamptz;
