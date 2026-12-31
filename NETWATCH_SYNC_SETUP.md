# Status Up/Down Netwatch di Aplikasi (Admin Saja)

Alur: MikroTik Pemalang (Netwatch) -> agen di CasaOS Tegal tiap menit
-> Edge Function `netwatch-sync` -> kolom `netwatch_*` di `profiles`
-> badge Up/Down di daftar pelanggan + kartu dashboard (web & APK,
admin saja). Data basi >3 menit tampil abu-abu, bukan Down palsu.

Sudah dikerjakan Muse:
- Migrasi SQL + Edge Function + UI web/APK (repo ini).
- Agen terpasang di CasaOS: `/opt/netwatch-sync/` + systemd timer
  (masih nonaktif), keypair SSH agen sudah dibuat, file public key
  `netwatch-sync.pub` sudah ada di MikroTik Pemalang.

Langkah Aziz (sekali saja, urut):

1. **Supabase SQL**: Dashboard > SQL Editor > paste isi
   `supabase/migrations/20261228_netwatch_status.sql` > Run.
   Harusnya "Success. No rows returned".

2. **Edge Function**: Dashboard > Edge Functions > Deploy a new
   function, nama `netwatch-sync`, paste isi
   `supabase/functions/netwatch-sync/index.ts` > Deploy.

3. **Secret**: buat kata sandi acak panjang sendiri (jangan kirim
   ke chat). Isi di dua tempat dengan nilai yang sama persis:
   - Supabase > Edge Functions > Secrets > `NETWATCH_SYNC_SECRET`
   - CasaOS, lewat terminal: 
     `sed -i 's/GANTI_SECRET_INI/SECRET-BAPAK/' /opt/netwatch-sync/env`

4. **User MikroTik read-only**: Winbox Pemalang > System > Users >
   tambah user `netwatch-sync`, group `read`, password acak saja
   (tidak dipakai login). Lalu di Terminal Winbox:
   `/user ssh-keys import public-key-file=netwatch-sync.pub user=netwatch-sync`

5. Kabari Muse "sudah" — Muse mengaktifkan timer agen di CasaOS,
   menjalankan sync pertama, dan memverifikasi badge Up/Down tampil
   di web/APK dengan angka yang cocok Netwatch.

## Push Notification Firebase (pelanggan down/up)

Sudah dikerjakan Muse (lokal, menunggu push APK sesudah reset
storage Actions 1 Jan 2027):
- APK: firebase_core + firebase_messaging, token perangkat admin
  disimpan ke tabel device_tokens. Proyek Firebase yang dipakai
  `selinggonet-push-notification` (google-services.json sudah ada
  di repo, package com.selinggonet.ispmgmt).
- Edge Function netwatch-sync mendeteksi perubahan status dan
  mengirim FCM ke admin, anti-spam 10 menit per pelanggan.

Langkah Aziz (sekali saja):
1. Supabase SQL Editor: jalankan
   `supabase/migrations/20261231_device_tokens_fcm.sql`.
2. Firebase Console > proyek selinggonet-push-notification >
   Project settings > Service accounts > Generate new private key.
   File JSON-nya jangan dikirim ke chat.
3. Supabase > Edge Functions > Secrets: tambah
   `FCM_SERVICE_ACCOUNT` dengan isi file JSON itu (seluruhnya).
4. Deploy ulang Edge Function `netwatch-sync` dengan isi
   `supabase/functions/netwatch-sync/index.ts` terbaru.
5. Pasang APK build baru, login sebagai admin, izinkan notifikasi.
   Token HP admin tersimpan otomatis; sesudah itu pelanggan yang
   down/up akan muncul sebagai push notification.
