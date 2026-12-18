# Skema Database Agentris

PostgreSQL dengan Prisma ORM 7. Sumber kebenaran skema adalah [`schema.prisma`](../apps/server/prisma/schema.prisma) dan folder [`migrations/`](../apps/server/prisma/migrations). Dokumen ini hanya ringkasannya.

## ERD

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "sesi login"
    users ||--o{ chat_logs : "mengirim"
    users |o--o{ penjualan : "mencatat"
    users |o--o{ pengeluaran : "mencatat"
    penjualan ||--|{ penjualan_detail : "berisi"
    menus |o--o{ penjualan_detail : "dirujuk"

    users {
        varchar id PK
        varchar nama
        varchar email UK
        text password_hash
        varchar role
        timestamptz created_at
        timestamptz updated_at
    }

    refresh_tokens {
        bigint id PK
        varchar user_id FK
        text token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz created_at
    }

    menus {
        varchar id_menu PK
        varchar kategori
        varchar nama_menu UK
        int harga
        text gambar_url
        boolean aktif
        timestamptz created_at
        timestamptz updated_at
    }

    penjualan {
        varchar id_transaksi PK
        varchar user_id FK
        date tanggal
        varchar sumber_pesanan
        int total_transaksi
        varchar sumber_data
        timestamptz created_at
    }

    penjualan_detail {
        varchar id_detail PK
        varchar id_transaksi FK
        varchar id_menu FK
        varchar nama_menu
        int jumlah
        int harga_satuan
        int subtotal
    }

    pengeluaran {
        varchar id_pengeluaran PK
        varchar batch_id
        varchar user_id FK
        date tanggal
        varchar nama_item
        varchar kategori
        text keterangan
        int total
        varchar sumber_data
        timestamptz created_at
    }

    chat_logs {
        bigint id PK
        varchar action_id UK
        varchar user_id FK
        text pesan_user
        varchar intent
        real confidence
        varchar response_type
        varchar status_konfirmasi
        jsonb draft_payload
        text balasan_ai
        varchar ref_transaksi_id
        varchar status
        varchar kode_error
        int durasi_ms
        timestamptz created_at
    }

    ulasan {
        varchar id_ulasan PK
        varchar sumber
        varchar nama_pelanggan
        smallint rating
        text isi_ulasan
        varchar sentimen
        real confidence
        date tanggal_ulasan
        timestamptz created_at
    }
```

## Tabel

| Tabel | Isi | Modul |
| :--- | :--- | :--- |
| `users` | Akun `owner` dan `staff` | [Users](../apps/server/src/services/Users/docs/README.md) |
| `refresh_tokens` | Sesi login (hash token, bisa dicabut) | [Authentication](../apps/server/src/services/Authentication/docs/README.md) |
| `menus` | Katalog menu dan harga | [Menus](../apps/server/src/services/Menus/docs/README.md) |
| `penjualan` | Satu baris per nota pemasukan | [Catatan](../apps/server/src/services/Catatan/docs/README.md) |
| `penjualan_detail` | Item di dalam nota | [Catatan](../apps/server/src/services/Catatan/docs/README.md) |
| `pengeluaran` | Satu baris per item pengeluaran | [Catatan](../apps/server/src/services/Catatan/docs/README.md) |
| `chat_logs` | Riwayat chat dan draft konfirmasi | [ChatBot](../apps/server/src/services/ChatBot/docs/README.md) |
| `ulasan` | Ulasan pelanggan dan sentimennya | [Ulasan](../apps/server/src/services/Ulasan/docs/README.md) |

## Aturan Penting

- **Penamaan:** kolom `snake_case` di database, `camelCase` di JSON API. Pemetaan dilakukan di Server.
- **Tipe:** rupiah `int` tanpa desimal. `tanggal` bertipe `date`. Waktu bertipe `timestamptz`.
- **Validasi** nilai di bawah dilakukan Server (Joi), bukan constraint database.
- **Snapshot harga:** `penjualan_detail` menyimpan `nama_menu` dan `harga_satuan` saat transaksi, jadi mengubah harga menu tidak mengubah nota lama.
- **Saat data dihapus:**

| Relasi | Saat induk dihapus |
| :--- | :--- |
| `users` → `refresh_tokens`, `chat_logs` | ikut terhapus |
| `users` → `penjualan`, `pengeluaran` | `user_id` jadi `NULL` |
| `penjualan` → `penjualan_detail` | ikut terhapus |
| `menus` → `penjualan_detail` | `id_menu` jadi `NULL` (menu yang pernah terjual hanya dinonaktifkan lewat API) |

Nilai kolom:

| Kolom | Nilai |
| :--- | :--- |
| `users.role` | `owner`, `staff` |
| `penjualan.sumber_pesanan`, `pengeluaran.kategori` | `Umum` (default), `GoFood`, `ShopeeFood` |
| `penjualan.sumber_data`, `pengeluaran.sumber_data` | `aplikasi` (default), `chat`, `sintetis`, `primer` |
| `ulasan.sumber` | `google_maps`, `gofood`, `shopeefood`, `manual` (default) |
| `ulasan.sentimen` | `positif`, `netral`, `negatif`, atau `NULL` bila belum dianalisis |
| `chat_logs.response_type` | `reply` (default), `confirmation`, `error` |
| `chat_logs.status_konfirmasi` | `none` (default), `pending`, `processing`, `approved`, `rejected`, `failed` |
| `chat_logs.status` | `sukses` (default), `gagal` |
| `chat_logs.kode_error` | `AI_TIMEOUT`, `AI_QUOTA_EXCEEDED`, `AI_UNAVAILABLE`, `SERVER_ERROR` |

Format ID: `USR-001`, `M001`, `PJ-XXXXXXXX`, `PJ-XXXXXXXX-01` (detail), `PG-XXXXXXXX`, `BATCH-XXXXXXXX`, `REV-XXXXXXXX`, `ACT-XXXXXXXX`.

## Mengelola Skema

Ubah `schema.prisma`, lalu buat migrasi dengan `npm run prisma:migrate`. Di server produksi jalankan `npm run prisma:deploy`. Perintah lengkapnya ada di [README server](../apps/server/README.md). Seed hanya membuat satu akun `owner` dari `SEED_OWNER_*` di `.env` (`npm run prisma:seed`), tanpa data contoh.
