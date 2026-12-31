# Database Schema (Neon PostgreSQL)

Skema SQL pada direktori ini merupakan implementasi dari rancangan ERD yang telah disetujui pada [docs/erd-neon.md](../docs/erd-neon.md) (PR #7).

## Struktur
- `db/migrations/0001_initial_schema.sql` — DDL awal untuk seluruh 21 tabel (`users`, `staff`, `rate_limits`, master tryout & soal, transaksi Mayar & `transaction_webhook_logs`, sesi ujian, serta konten/pengaturan).

## Cara Menerapkan ke Neon (Staging / Development)
```bash
psql "$DATABASE_URL" -f db/migrations/0001_initial_schema.sql
```

## Catatan
- Skrip migrasi data Firestore → Neon dipisahkan pada PR tersendiri setelah skema SQL ini disetujui.
- Saat repositori digabung menjadi monorepo (`iodacademy/tryoutin`), direktori ini akan dipindahkan ke `packages/db`.
