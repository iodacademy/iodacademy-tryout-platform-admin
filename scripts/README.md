# Skrip Migrasi Firestore → Neon

Skrip migrasi data dari Firestore ke PostgreSQL (Neon) sesuai skema `db/migrations/0001_initial_schema.sql` (PR #9) dan rancangan ERD `docs/erd-neon.md` (PR #7).

## Prasyarat
- Variabel lingkungan Firebase Admin di `.env.local`: `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
- `DATABASE_URL` koneksi PostgreSQL Neon (untuk mode tulis & verifikasi)

## Cara Menjalankan

### 1. Dry Run (Baca Firestore saja, tanpa menulis ke Neon)
```bash
node scripts/migrate-firestore-to-neon.mjs --dry-run
```

### 2. Migrasi Penuh + Verifikasi `COUNT(*)`
```bash
DATABASE_URL="postgres://..." node scripts/migrate-firestore-to-neon.mjs
```

### 3. Verifikasi `COUNT(*)` Saja
```bash
DATABASE_URL="postgres://..." node scripts/migrate-firestore-to-neon.mjs --verify-only
```

## Perilaku Penting
- **Soal lama tanpa paket:** Soal pada jalur `tryouts/{tryoutId}/questions` otomatis dibuatkan paket bayangan `"Paket 1"` pada tabel `pakets` sehingga `questions.paket_id` tetap `NOT NULL`.
- **Log webhook:** `transactions.webhookLog[]` dipetakan ke tabel `transaction_webhook_logs`.
- **PIN staf:** `staff.accessCode` di-hash menggunakan `crypto.scryptSync` ke kolom `staff.access_code_hash`.
- **Midtrans pending:** Transaksi `pending` dengan `gateway = 'midtrans'` otomatis diubah menjadi `expired` sebelum cut-over (sistem baru Mayar-only).
