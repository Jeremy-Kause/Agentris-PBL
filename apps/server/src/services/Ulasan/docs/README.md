# Ulasan

Ulasan pelanggan beserta sentimennya. Sentimen dilabeli otomatis oleh AI Service saat ulasan disimpan.
Format respons dan status code umum ada di [API Contract](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

| Method | Endpoint | Akses |
| :---: | :--- | :--- |
| `GET` | [`/api/ulasan`](#get-apiulasan) | Login |
| `POST` | [`/api/ulasan`](#post-apiulasan) | Login |
| `DELETE` | [`/api/ulasan/:id`](#delete-apiulasanid) | Login, role `owner` |

Bentuk satu ulasan:

```json
{ "id": "REV-7K3P9X2A", "sumber": "google_maps", "namaPelanggan": "Budi", "rating": 5, "isiUlasan": "Kuah sotonya segar.", "sentimen": "positif", "confidence": 0.94, "tanggal": "2026-12-18", "createdAt": "2026-12-18T05:20:00.000Z" }
```

`sentimen` adalah `positif`, `netral`, `negatif`, atau `null` bila belum dianalisis.

## GET /api/ulasan

Query (semua opsional):

| Param | Aturan |
| :--- | :--- |
| `startDate`, `endDate` | `YYYY-MM-DD`, `startDate` tidak boleh lebih besar dari `endDate` |
| `sentimen` | `positif`, `netral`, atau `negatif` |
| `sumber` | `google_maps`, `gofood`, `shopeefood`, atau `manual` |
| `search` | teks pada isi ulasan atau nama pelanggan (maks. 100 karakter) |

Urutan: tanggal ulasan terbaru dulu. Response `200` `data`:

```json
{
  "summary": { "total": 10, "positif": 7, "netral": 1, "negatif": 2, "belumDianalisis": 0, "positifPct": 70, "netralPct": 10, "negatifPct": 20, "averageRating": 4.3 },
  "reviews": [ /* ulasan */ ]
}
```

`averageRating` dihitung dari ulasan yang punya rating (`0` bila tidak ada).

## POST /api/ulasan

Simpan 1–50 ulasan sekaligus. Request:

```json
{ "reviews": [ { "sumber": "manual", "namaPelanggan": "Budi", "rating": 5, "isiUlasan": "Kuah sotonya segar.", "tanggal": "2026-12-18" } ] }
```

| Field | Aturan |
| :--- | :--- |
| `sumber` | opsional, default `manual` |
| `namaPelanggan` | opsional, maks. 100 karakter |
| `rating` | opsional, 1–5 atau `null` |
| `isiUlasan` | wajib, 5–2000 karakter |
| `tanggal` | wajib, `YYYY-MM-DD` |

Response `201` (`N ulasan berhasil disimpan`): `data` berisi `{ "saved": [ /* ulasan */ ] }`. Error `400` input tidak valid.

Jika AI Service tidak diatur, tidak menjawab dalam 8 detik, atau error, ulasan **tetap tersimpan** dengan `sentimen` dan `confidence` bernilai `null`.

## DELETE /api/ulasan/:id

Response `200` (`Ulasan berhasil dihapus`). Error: `403` bukan `owner`, `404` ID tidak ada.

## Kontrak Server ke AI Service

Server memanggil `POST {AI_SERVICE_URL}/sentiment` dengan header `X-API-Key` (nilai `AI_INTERNAL_API_KEY`). Spesifikasi lengkap ada di [README AI Service](../../../../../ai-service/README.md#post-sentiment).

```json
// request
{ "reviews": [ { "id": "REV-7K3P9X2A", "text": "Kuah sotonya segar." } ] }
// response
{ "results": [ { "id": "REV-7K3P9X2A", "sentiment": "positif", "confidence": 0.94 } ], "summary": { "positif": 1, "netral": 0, "negatif": 0 } }
```

---

Kode: [routes](../routes/index.js) · [controller](../controller/ulasanController.js) · tabel `Ulasan` di [schema.prisma](../../../../prisma/schema.prisma)
