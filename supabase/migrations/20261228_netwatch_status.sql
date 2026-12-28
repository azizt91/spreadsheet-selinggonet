-- Status Up/Down pelanggan dari Netwatch MikroTik Pemalang.
-- Diisi oleh agen sync di CasaOS Tegal lewat Edge Function netwatch-sync
-- (service role), dicocokkan per profiles.ip_static_pppoe.
-- Ditampilkan hanya di sisi admin (web + APK).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS netwatch_status text,
  ADD COLUMN IF NOT EXISTS netwatch_since timestamptz,
  ADD COLUMN IF NOT EXISTS netwatch_updated_at timestamptz;

COMMENT ON COLUMN public.profiles.netwatch_status IS
  'Status Netwatch MikroTik: up/down, NULL bila belum pernah tersync';
COMMENT ON COLUMN public.profiles.netwatch_since IS
  'Sejak kapan status Netwatch saat ini berlaku (dari MikroTik)';
COMMENT ON COLUMN public.profiles.netwatch_updated_at IS
  'Terakhir agen sync mengirim status; >3 menit berarti data basi';

-- get_all_customers: tambah kolom netwatch ke hasil.
-- Return type berubah, jadi fungsi lama harus di-drop dulu.
DROP FUNCTION IF EXISTS public.get_all_customers(text, text);

CREATE FUNCTION public.get_all_customers(
    p_filter text DEFAULT 'all'::text,
    p_search_term text DEFAULT ''::text
)
RETURNS TABLE(
    id uuid,
    idpl text,
    full_name text,
    address text,
    gender text,
    whatsapp_number text,
    role text,
    photo_url text,
    status public.customer_status,
    installation_date date,
    device_type text,
    ip_static_pppoe text,
    created_at timestamptz,
    churn_date date,
    netwatch_status text,
    netwatch_since timestamptz,
    netwatch_updated_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.id,
        p.idpl,
        p.full_name,
        p.address,
        p.gender,
        p.whatsapp_number,
        p.role,
        p.photo_url,
        p.status,
        p.installation_date,
        p.device_type,
        p.ip_static_pppoe,
        p.created_at,
        p.churn_date,
        p.netwatch_status,
        p.netwatch_since,
        p.netwatch_updated_at
    FROM public.profiles p
    WHERE
        p.role = 'USER'
        AND (
            p_filter = 'all' OR
            (p_filter = 'active' AND p.status = 'AKTIF'::customer_status) OR
            (p_filter = 'inactive' AND p.status = 'NONAKTIF'::customer_status)
        )
        AND (
            p_search_term = '' OR
            LOWER(p.full_name) LIKE LOWER('%' || p_search_term || '%') OR
            LOWER(p.idpl) LIKE LOWER('%' || p_search_term || '%') OR
            LOWER(p.whatsapp_number) LIKE LOWER('%' || p_search_term || '%') OR
            LOWER(p.address) LIKE LOWER('%' || p_search_term || '%')
        )
    ORDER BY
        CASE WHEN p.status = 'AKTIF'::customer_status THEN 0 ELSE 1 END,
        p.full_name ASC;
END;
$$;

GRANT ALL ON FUNCTION public.get_all_customers(text, text) TO anon;
GRANT ALL ON FUNCTION public.get_all_customers(text, text) TO authenticated;
GRANT ALL ON FUNCTION public.get_all_customers(text, text) TO service_role;
