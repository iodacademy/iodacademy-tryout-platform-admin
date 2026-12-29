# Rancangan ERD Neon (PostgreSQL) — TryoutIn

> [!NOTE]
> Dokumen ini memetakan seluruh koleksi dan subkoleksi Firestore dari `iodacademy-tryout-platform-admin` dan `iodacademy-tryout-platform-client` ke skema relasional PostgreSQL (**Neon** + **Drizzle ORM**), sekaligus mengakomodasi catatan review Kak Rama (rate-limit bersama, hashing PIN staf, serta pembayaran Mayar-only).

---

## 1. Diagram Relasi (ERD)

```mermaid
erDiagram
    users ||--o{ user_active_tryouts : "mengaktifkan"
    users ||--o{ event_access : "memiliki akses"
    users ||--o{ tryout_sessions : "mengerjakan"
    users ||--o{ transactions : "melakukan"
    users ||--o{ quota_transactions : "riwayat kuota"
    users ||--o{ announcement_submissions : "mengirim"

    packages ||--o{ transactions : "dibeli pada"
    transactions ||--o{ transaction_webhook_logs : "mencatat webhook"
    transactions ||--o{ quota_transactions : "memicu"
    transactions ||--o{ event_access : "membuka"

    categories ||--o{ subtest_types : "memiliki"
    categories ||--o{ jenis_cat : "mengelompokkan"
    jenis_cat ||--o{ tryouts : "mengategorikan"

    tryouts ||--o{ pakets : "terdiri dari"
    pakets ||--o{ questions : "berisi"
    tryouts ||--o{ user_active_tryouts : "diaktifkan"
    tryouts ||--o{ tryout_sessions : "diujikan"
    pakets ||--o{ tryout_sessions : "paket ujian"

    events ||--o{ event_access : "diikuti"
    tryouts ||--o{ events : "terhubung"

    announcements ||--o{ announcement_submissions : "menerima"
```

---

## 2. Pemetaan Koleksi Firestore → Tabel Neon

| Koleksi / Subkoleksi Firestore | Tabel Neon | Catatan Perubahan |
| :--- | :--- | :--- |
| `users/{humanId}` | `users` | `uid` (Firebase Auth UID) dijadikan `PK` atau `UNIQUE NOT NULL` agar konsisten di seluruh FK |
| `staff/{uid}` | `staff` | `accessCode` plaintext diganti menjadi `access_code_hash` |
| *(baru — pengganti `Map()` in-memory)* | `rate_limits` | Menyimpan batas percobaan login lintas instance serverless/Workers |
| `tryoutSettings/master/categories` | `categories` | Master kategori ujian (fleksibel: BUMN, CPNS, UTBK, dll.) |
| `tryoutSettings/master/jenisCat` | `jenis_cat` | Jenis tes/CAT |
| `tryoutSettings/master/subtestTypes` | `subtest_types` | Tipe subtes + aturan penilaian (`scoring_type`, ambang batas) |
| `tryouts` | `tryouts` | Master paket tryout |
| `tryouts/{id}/pakets` | `pakets` | Subkoleksi dipromosikan ke tabel dengan FK `tryout_id` |
| `tryouts/{id}/pakets/{id}/questions` & `tryouts/{id}/questions` | `questions` | Subkoleksi dipromosikan ke tabel dengan FK `paket_id`; soal lama tanpa paket ditampung ke paket bayangan `"Paket 1"` saat migrasi |
| `packages` | `packages` | Paket top-up diamond/kuota |
| `transactions` | `transactions` | Kolom Midtrans (`snapToken`) dihapus; khusus **Mayar** (`mayar_invoice_id`, `mayar_transaction_id`); transaksi `pending` Midtrans di-expire sebelum *cut-over* |
| `transactions.webhookLog[]` | `transaction_webhook_logs` | Array log webhook dipisahkan ke tabel relasional agar bisa diurutkan dan dibersihkan berkala |
| `users/{uid}/quotaTransactions` | `quota_transactions` | Subkoleksi dipromosikan ke tabel dengan FK `user_uid` |
| `users/{uid}/activeTryouts` | `user_active_tryouts` | Subkoleksi dipromosikan ke tabel dengan FK `user_uid`, `tryout_id` |
| `events` | `events` | Event/kompetisi tryout |
| `users/{uid}/eventAccess` | `event_access` | Subkoleksi dipromosikan ke tabel dengan FK `user_uid`, `event_id` |
| `users/{uid}/tryoutSessions` | `tryout_sessions` | Subkoleksi dipromosikan ke tabel dengan FK `user_uid`, `tryout_id`, `paket_id` |
| `announcements` | `announcements` | Pengumuman/feedback |
| `announcement_submissions` | `announcement_submissions` | Respons peserta terhadap pengumuman |
| `landing_pages` | `landing_pages` | Konfigurasi halaman promo/landing |
| `settings/*` | `settings` | Pengaturan global aplikasi (JSONB key-value) |

---

## 3. Detail Skema Tabel (Untuk `packages/db`)

### A. Pengguna, Staf & Keamanan

#### 1. `users`
- `uid` `text PK` — Firebase Auth UID (menjadi acuan tunggal seluruh relasi).
- `human_id` `text UNIQUE NOT NULL` — ID yang mudah dibaca admin (mis. `USR-BUDI-X1A`).
- `name` `text NOT NULL`
- `email` `text UNIQUE NOT NULL`
- `photo_url` `text DEFAULT ''`
- `role` `text NOT NULL DEFAULT 'user'`
- `city` `text DEFAULT ''`
- `province` `text DEFAULT ''`
- `institution` `text DEFAULT ''`
- `tryout_quota` `integer NOT NULL DEFAULT 0`
- `total_quota_earned` `integer NOT NULL DEFAULT 0`
- `diamond_balance` `integer NOT NULL DEFAULT 0`
- `quota_expiry_date` `timestamptz`
- `is_active` `boolean NOT NULL DEFAULT true`
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`

#### 2. `staff`
- `uid` `text PK` — Firebase Auth UID staf.
- `name` `text NOT NULL`
- `email` `text UNIQUE NOT NULL`
- `role` `text NOT NULL` — `super_admin` | `admin_lms` | `admin_sales` (sesuai `ALLOWED_STAFF_ROLES`).
- `access_code_hash` `text` — Hash dari PIN/kode akses (menggantikan `accessCode` plaintext di Firestore).
- `photo_url` `text DEFAULT ''`
- `last_login` `timestamptz` — diisi tiap staf login dan ditampilkan di kolom "Login Terakhir" (`StaffManager`).
- `is_active` `boolean NOT NULL DEFAULT true`
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`

#### 3. `rate_limits` *(Baru)*
- `key` `text PK` — contoh: `verify-pin:<ip>` atau `login:<ip>`.
- `attempts` `integer NOT NULL DEFAULT 1`
- `first_attempt_at` `timestamptz NOT NULL DEFAULT now()`
- `expires_at` `timestamptz NOT NULL` — index pada `expires_at` untuk pembersihan periodik.

---

### B. Master Kategori, Tryout, Paket Soal & Soal

#### 4. `categories`
- `id` `text PK` (mempertahankan ID dokumen Firestore saat migrasi)
- `name` `text NOT NULL`
- `slug` `text UNIQUE`
- `icon_slug` `text` — slug ikon kategori (`CategoryManager`).
- `description` `text`
- `created_at` `timestamptz NOT NULL DEFAULT now()`

#### 5. `jenis_cat`
- `id` `text PK`
- `category_id` `text REFERENCES categories(id) ON DELETE SET NULL`
- `name` `text NOT NULL`
- `description` `text`
- `created_at` `timestamptz NOT NULL DEFAULT now()`

#### 6. `subtest_types`
- `id` `text PK`
- `category_id` `text REFERENCES categories(id) ON DELETE CASCADE`
- `name` `text NOT NULL`
- `scoring_type` `text NOT NULL DEFAULT 'standard'` — mis. `standard` | `tkp_weighted`
- `passing_grade` `integer DEFAULT 0`
- `duration_minutes` `integer DEFAULT 0`
- `created_at` `timestamptz NOT NULL DEFAULT now()`

#### 7. `tryouts`
- `id` `text PK`
- `title` `text NOT NULL`
- `description` `text`
- `jenis_cat_id` `text REFERENCES jenis_cat(id) ON DELETE SET NULL`
- `category_name` `text`
- `status` `text NOT NULL DEFAULT 'draft'` — `draft` | `online` | `archived`
- `quota_cost` `integer NOT NULL DEFAULT 1`
- `max_attempts` `integer NOT NULL DEFAULT 1`
- `cover_image_url` `text` — diarahkan ke Cloudflare R2 setelah migrasi media.
- `scoring_config` `jsonb DEFAULT '{}'` — aturan perhitungan skor & ambang batas tryout.
- `metadata` `jsonb DEFAULT '{}'` — konfigurasi tambahan (subtes, urutan, dll.).
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`

#### 8. `pakets`
- `id` `text PK`
- `tryout_id` `text NOT NULL REFERENCES tryouts(id) ON DELETE CASCADE`
- `name` `text NOT NULL`
- `order_index` `integer NOT NULL DEFAULT 0`
- `subtest_type_id` `text REFERENCES subtest_types(id) ON DELETE SET NULL`
- `duration_minutes` `integer DEFAULT 0`
- `created_at` `timestamptz NOT NULL DEFAULT now()`

#### 9. `questions`
- `id` `text PK`
- `paket_id` `text NOT NULL REFERENCES pakets(id) ON DELETE CASCADE`
- `tryout_id` `text NOT NULL REFERENCES tryouts(id) ON DELETE CASCADE`
- `order_index` `integer NOT NULL DEFAULT 0`
- `question_text` `text NOT NULL`
- `images` `jsonb NOT NULL DEFAULT '[]'` — array URL gambar soal di Cloudflare R2 (mendukung multi-gambar).
- `options` `jsonb NOT NULL` — array opsi jawaban (termasuk teks/gambar opsi).
- `scoring_type` `text NOT NULL DEFAULT 'standard'` — `standard` | `tkp_weighted`
- `correct_index` `integer` — **hanya diakses di server** (tidak dikirim ke browser saat ujian).
- `weighted_scores` `jsonb` — bobot nilai per opsi untuk soal TKP (**hanya diakses di server**).
- `explanation` `text` — pembahasan soal.
- `explanation_media` `jsonb DEFAULT '{}'` — media pembahasan (`image` / `video` / `document`).
- `created_at` `timestamptz NOT NULL DEFAULT now()`

---

### C. Paket Penjualan, Transaksi Mayar & Kuota

#### 10. `packages`
- `id` `text PK`
- `name` `text NOT NULL`
- `price` `integer NOT NULL`
- `quota_amount` `integer NOT NULL DEFAULT 1`
- `active_period` `text NOT NULL DEFAULT '6 Bulan'`
- `features` `jsonb DEFAULT '[]'`
- `is_active` `boolean NOT NULL DEFAULT true`
- `created_at` `timestamptz NOT NULL DEFAULT now()`

#### 11. `transactions` *(Mayar-Only)*
- `order_id` `text PK` — contoh: `MYR-xxxxx-173...`
- `user_uid` `text NOT NULL REFERENCES users(uid) ON DELETE RESTRICT`
- `package_id` `text REFERENCES packages(id) ON DELETE SET NULL`
- `package_name` `text NOT NULL`
- `user_name` `text DEFAULT ''`
- `user_email` `text DEFAULT ''`
- `amount` `integer NOT NULL`
- `quota_amount` `integer NOT NULL DEFAULT 1`
- `active_period` `text NOT NULL DEFAULT '6 Bulan'`
- `status` `text NOT NULL DEFAULT 'pending'` — `pending` | `settlement` | `failed` | `expired`
- `gateway` `text NOT NULL DEFAULT 'mayar'`
- `gateway_mode` `text NOT NULL DEFAULT 'production'` — `sandbox` | `production`
- `invoice_url` `text`
- `mayar_invoice_id` `text` *(UNIQUE/INDEX)*
- `mayar_transaction_id` `text` *(INDEX)*
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`

#### 12. `transaction_webhook_logs` *(Baru)*
- `id` `uuid PK DEFAULT gen_random_uuid()`
- `order_id` `text NOT NULL REFERENCES transactions(order_id) ON DELETE CASCADE`
- `event` `text NOT NULL`
- `payload` `jsonb NOT NULL DEFAULT '{}'`
- `note` `text DEFAULT ''`
- `received_at` `timestamptz NOT NULL DEFAULT now()` *(INDEX untuk pengurutan modal Riwayat Webhook & pembersihan berkala)*

#### 13. `quota_transactions`
- `id` `uuid PK DEFAULT gen_random_uuid()`
- `user_uid` `text NOT NULL REFERENCES users(uid) ON DELETE CASCADE`
- `type` `text NOT NULL` — `credit` | `debit`
- `amount` `integer NOT NULL`
- `balance_before` `integer NOT NULL`
- `balance_after` `integer NOT NULL`
- `ref_type` `text NOT NULL` — `purchase` | `activation` | `expiration`
- `ref_id` `text NOT NULL` — merujuk ke `transactions.order_id` atau `tryouts.id`
- `note` `text DEFAULT ''`
- `created_at` `timestamptz NOT NULL DEFAULT now()`

---

### D. Event, Aktivasi & Sesi Ujian Peserta

#### 14. `events`
- `id` `text PK`
- `title` `text NOT NULL`
- `tryout_id` `text REFERENCES tryouts(id) ON DELETE SET NULL`
- `category_id` `text REFERENCES categories(id) ON DELETE SET NULL`
- `start_time` `timestamptz`
- `end_time` `timestamptz`
- `is_active` `boolean NOT NULL DEFAULT true`
- `created_at` `timestamptz NOT NULL DEFAULT now()`

#### 15. `user_active_tryouts`
- `id` `uuid PK DEFAULT gen_random_uuid()`
- `user_uid` `text NOT NULL REFERENCES users(uid) ON DELETE CASCADE`
- `tryout_id` `text NOT NULL REFERENCES tryouts(id) ON DELETE CASCADE`
- `activated_at` `timestamptz NOT NULL DEFAULT now()`
- `quota_used` `integer NOT NULL DEFAULT 1`
- `attempt_count` `integer NOT NULL DEFAULT 0`
- `max_attempts` `integer NOT NULL DEFAULT 1`
- `best_score` `numeric(8,2)`
- `best_session_id` `text`
- `assigned_pakets` `jsonb NOT NULL DEFAULT '[]'`
- `revealed_pakets` `jsonb NOT NULL DEFAULT '[]'` — daftar paket yang pembahasannya sudah dibuka peserta.
- `UNIQUE (user_uid, tryout_id)`

#### 16. `event_access`
- `id` `uuid PK DEFAULT gen_random_uuid()`
- `user_uid` `text NOT NULL REFERENCES users(uid) ON DELETE CASCADE`
- `event_id` `text NOT NULL REFERENCES events(id) ON DELETE CASCADE`
- `transaction_id` `text REFERENCES transactions(order_id) ON DELETE SET NULL`
- `activated_at` `timestamptz NOT NULL DEFAULT now()`
- `expires_at` `timestamptz`
- `is_expired` `boolean NOT NULL DEFAULT false`
- `attempt_count` `integer NOT NULL DEFAULT 0`
- `max_attempts` `integer NOT NULL DEFAULT 1`
- `best_score` `numeric(8,2)`
- `UNIQUE (user_uid, event_id)`

#### 17. `tryout_sessions`
- `session_id` `text PK`
- `user_uid` `text NOT NULL REFERENCES users(uid) ON DELETE CASCADE`
- `tryout_id` `text NOT NULL REFERENCES tryouts(id) ON DELETE CASCADE`
- `paket_id` `text NOT NULL REFERENCES pakets(id) ON DELETE CASCADE`
- `source_type` `text NOT NULL` — `mandiri` | `event`
- `source_id` `text NOT NULL`
- `attempt_number` `integer NOT NULL DEFAULT 1`
- `started_at` `timestamptz NOT NULL DEFAULT now()`
- `finished_at` `timestamptz`
- `status` `text NOT NULL DEFAULT 'in_progress'` — `in_progress` | `finished` | `timeout`
- `answers` `jsonb NOT NULL DEFAULT '{}'`
- `subtest_scores` `jsonb NOT NULL DEFAULT '{}'`
- `subtest_timings` `jsonb NOT NULL DEFAULT '{}'`
- `total_score` `numeric(8,2) NOT NULL DEFAULT 0`
- `time_used_seconds` `integer NOT NULL DEFAULT 0`
- `fullscreen_exit_count` `integer NOT NULL DEFAULT 0` — pencatatan anti-curang (keluar layar penuh).
- `current_subtest_index` `integer NOT NULL DEFAULT 0` — posisi subtes terakhir untuk mendukung fitur *Resume Exam*.
- `province` `text DEFAULT ''`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`

---

### E. Pengumuman, Landing Page & Pengaturan

#### 18. `announcements`
- `id` `text PK`
- `title` `text NOT NULL`
- `content` `text`
- `start_time` `timestamptz`
- `end_time` `timestamptz`
- `is_active` `boolean NOT NULL DEFAULT true`
- `locations` `jsonb NOT NULL DEFAULT '[]'` — filter halaman tampil di client.
- `metadata` `jsonb DEFAULT '{}'`
- `created_at` `timestamptz NOT NULL DEFAULT now()`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`

#### 19. `announcement_submissions`
- `id` `text PK`
- `announcement_id` `text NOT NULL REFERENCES announcements(id) ON DELETE CASCADE`
- `user_uid` `text REFERENCES users(uid) ON DELETE SET NULL`
- `payload` `jsonb NOT NULL DEFAULT '{}'`
- `created_at` `timestamptz NOT NULL DEFAULT now()`

#### 20. `landing_pages`
- `id` `text PK`
- `slug` `text UNIQUE`
- `title` `text`
- `config` `jsonb NOT NULL DEFAULT '{}'`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`

#### 21. `settings`
- `key` `text PK` — contoh: `'payment'` (hanya Mayar, tanpa Midtrans)
- `value` `jsonb NOT NULL DEFAULT '{}'`
- `updated_at` `timestamptz NOT NULL DEFAULT now()`

---

## 4. Keputusan Desain & Checklist Migrasi

1. **Konsistensi Primary Key `users`:** Di Firestore lama, sebagian dokumen `users` memakai `humanId` (`USR-...`) dan sebagian memakai `uid`. Di Neon, `users.uid` (Firebase Auth UID) dijadikan `PK` tunggal agar seluruh `FOREIGN KEY` konsisten dan bebas duplikat.
2. **Keamanan Staf & Rate-Limit:**
   - `staff.access_code_hash` menggantikan `accessCode` plaintext.
   - `rate_limits` menggantikan `Map()` in-memory di `verify-pin` agar efektif di Cloudflare Workers.
3. **Penanganan Soal Lama Tanpa Paket (`questions.paket_id NOT NULL`):** Untuk soal lama di Firestore yang tersimpan langsung pada jalur `tryouts/{tryoutId}/questions` (tanpa subkoleksi `pakets`), skrip migrasi wajib membuatkan paket bayangan `"Paket 1"` pada tabel `pakets` terlebih dahulu dan memetakan seluruh soal tersebut ke `paket_id` tersebut, sehingga `questions.paket_id` tetap `NOT NULL` dan tidak ada soal yang terbuang.
4. **Penanganan Transaksi Pending Midtrans Lama:** Sebelum *cut-over* migrasi ke Neon (yang bersifat Mayar-only tanpa integrasi Midtrans), seluruh transaksi Midtrans yang masih berstatus `pending` di Firestore diubah statusnya menjadi `expired` terlebih dahulu.
5. **Verifikasi Migrasi Data:** Sesuai *Definisi Selesai* di brief, skrip migrasi wajib memverifikasi `COUNT(*)` setiap tabel di Neon sama dengan jumlah dokumen pada koleksi/subkoleksi asalnya di Firestore (termasuk jumlah item `webhookLog` ke `transaction_webhook_logs` dan soal jalur lama ke `questions`).
