# Menus

Katalog menu warung. Semua pengguna yang login boleh melihat menu, hanya `owner` yang boleh menambah, mengubah, dan menghapus.
Format respons dan status code umum ada di [API Contract](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

| Method | Endpoint | Akses |
| :---: | :--- | :--- |
| `POST` | [`/api/menus`](#post-apimenus) | Login, role `owner` |
| `GET` | [`/api/menus`](#get-apimenus) | Login |
| `GET` | [`/api/menus/name/:name`](#get-apimenusnamename) | Login |
| `GET` | [`/api/menus/:id`](#get-apimenusid) | Login |
| `PUT` | [`/api/menus/:id`](#put-apimenusid) | Login, role `owner` |
| `DELETE` | [`/api/menus/:id`](#delete-apimenusid) | Login, role `owner` |

Bentuk satu menu di `data`:

```json
{ "id": "M001", "name": "Soto ayam", "kategori": "Soto", "price": 10000, "image": null, "aktif": true, "createdAt": "2026-12-01T01:55:00.000Z", "updatedAt": "2026-12-01T01:55:00.000Z" }
```

ID dibuat berurutan (`M001`, `M002`, ...). Nama menu harus unik (tanpa membedakan huruf besar/kecil).

## POST /api/menus

Request:

```json
{ "name": "Soto ayam", "kategori": "Soto", "price": 10000, "image": "", "aktif": true }
```

| Field | Aturan |
| :--- | :--- |
| `name` | wajib, 1–100 karakter |
| `kategori` | wajib, 1–50 karakter |
| `price` | wajib, bilangan bulat ≥ 0 (rupiah) |
| `image` | opsional, teks atau kosong |
| `aktif` | opsional, default `true` |

Response `201`: `message` `Menu berhasil ditambahkan`, `data` berisi menu. Error: `400` input tidak valid, `409` nama sudah terdaftar.

## GET /api/menus

Daftar menu. `data` berupa **array menu** (tidak dibungkus objek). Urutan: per kategori mengikuti menu yang pertama didaftarkan, lalu menurut ID.

Query (semua opsional):

| Param | Arti |
| :--- | :--- |
| `search` | nama mengandung teks ini |
| `kategori` | kategori persis (tanpa beda huruf besar/kecil) |
| `aktif` | `true` atau `false` |

## GET /api/menus/name/:name

Cari menu yang namanya mengandung `:name`. `data` berupa array menu. Error `404` bila tidak ada yang cocok.

## GET /api/menus/:id

Detail satu menu. Error `404` bila ID tidak ada.

## PUT /api/menus/:id

Ubah menu. Body berisi satu atau lebih field `name`, `kategori`, `price`, `image`, `aktif` (aturan sama seperti tambah, minimal satu field). Response `200` berisi menu terbaru. Error: `400`, `404`, `409` nama sudah dipakai menu lain.

## DELETE /api/menus/:id

- Menu **belum pernah terjual**: dihapus permanen. `data` berisi menu dengan `"deleted": true`.
- Menu **sudah pernah terjual**: hanya dinonaktifkan (`aktif: false`) supaya riwayat transaksi tetap utuh. `data` berisi menu dengan `"deleted": false`.

Error `404` bila ID tidak ada.

---

Kode: [routes](../routes/index.js) · [controller](../controller/menuController.js) · tabel `Menu` di [schema.prisma](../../../../prisma/schema.prisma)
