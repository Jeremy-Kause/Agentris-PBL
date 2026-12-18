import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { sortMenusByCategory } from "../src/services/Menus/utils/menuFormatter.js";
import {
  buildCatatanWhere,
  buildPaginationMeta,
  resolvePagination,
} from "../src/services/Catatan/utils/catatanQuery.js";
import { menuQuerySchema } from "../src/services/Menus/validation/schema.js";
import { buildPengeluaranRecords } from "../src/services/Catatan/utils/pengeluaranBuilder.js";
import { catatanListQuerySchema } from "../src/services/Catatan/validation/schema.js";

const menu = (idMenu, kategori) => ({ idMenu, kategori });

describe("Urutan menu", () => {
  test("dikelompokkan per kategori sesuai menu pertama yang didaftarkan", () => {
    const sorted = sortMenusByCategory([
      menu("M012", "Minuman"),
      menu("M009", "Penyetan"),
      menu("M002", "Soto"),
      menu("M013", "Minuman"),
      menu("M001", "Soto"),
      menu("M010", "Nasi Goreng"),
    ]);

    assert.deepEqual(
      sorted.map((item) => item.idMenu),
      ["M001", "M002", "M009", "M010", "M012", "M013"],
    );
  });

  test("ID empat digit tetap urut setelah tiga digit", () => {
    const sorted = sortMenusByCategory([menu("M1000", "Soto"), menu("M999", "Soto")]);
    assert.deepEqual(sorted.map((item) => item.idMenu), ["M999", "M1000"]);
  });
});

describe("Filter dan pagination catatan", () => {
  test("kanal memakai kolom sesuai tabel", () => {
    assert.deepEqual(buildCatatanWhere({ kanal: "GoFood" }, "sumberPesanan"), {
      sumberPesanan: "GoFood",
    });
    assert.deepEqual(buildCatatanWhere({ kanal: "GoFood" }, "kategori"), {
      kategori: "GoFood",
    });
    assert.deepEqual(buildCatatanWhere({}, "kategori"), {});
  });

  test("tanpa page dan limit semua data dikirim; dengan salah satunya dibagi per halaman", () => {
    assert.equal(resolvePagination({}), null);
    assert.deepEqual(resolvePagination({ page: 3 }), { page: 3, limit: 20, skip: 40, take: 20 });
    assert.deepEqual(resolvePagination({ limit: 5 }), { page: 1, limit: 5, skip: 0, take: 5 });
    assert.deepEqual(buildPaginationMeta({ page: 2, limit: 5 }, 11), {
      page: 2,
      limit: 5,
      total: 11,
      totalPages: 3,
    });
  });

  test("validasi query: kanal resmi, page >= 1, limit 1-100", () => {
    const check = (query) =>
      catatanListQuerySchema.validate(query, { abortEarly: false, allowUnknown: false }).error;

    assert.equal(check({ kanal: "ShopeeFood", page: 2, limit: 100 }), undefined);
    assert.ok(check({ kanal: "Tokopedia" }));
    assert.ok(check({ page: 0 }));
    assert.ok(check({ limit: 101 }));
    assert.ok(check({ limit: 0 }));
  });
});

describe("Validasi query menu", () => {
  test("menerima search, kategori, dan aktif valid serta menolak aktif tidak valid", () => {
    const validate = (query) =>
      menuQuerySchema.validate(query, {
        abortEarly: false,
        allowUnknown: false,
        stripUnknown: true,
      });

    const valid = validate({ search: "  Soto  ", kategori: "Makanan", aktif: "true" });
    assert.equal(valid.error, undefined);
    assert.deepEqual(valid.value, { search: "Soto", kategori: "Makanan", aktif: true });

    const validFalse = validate({ aktif: "false" });
    assert.equal(validFalse.error, undefined);
    assert.deepEqual(validFalse.value, { aktif: false });

    const invalid = validate({ aktif: "bukan-boolean" });
    assert.ok(invalid.error);
  });
});

describe("Builder pengeluaran", () => {
  test("satu item menghasilkan batchId null", () => {
    const { batchId, records } = buildPengeluaranRecords({
      tanggal: "2026-04-01",
      kategori: "Bahan Baku",
      items: [{ item: "Beras", harga: 50000, keterangan: "" }],
      userId: "USR-001",
    });

    assert.equal(batchId, null);
    assert.equal(records.length, 1);
    assert.equal(records[0].batchId, null);
    assert.equal(records[0].userId, "USR-001");
    assert.equal(records[0].namaItem, "Beras");
    assert.equal(records[0].keterangan, null);
    assert.equal(records[0].total, 50000);
    assert.equal(records[0].sumberData, "aplikasi");
    assert.match(records[0].idPengeluaran, /^PG-/);
  });

  test("banyak item berbagi batchId dan mendukung sumberData khusus", () => {
    const { batchId, records } = buildPengeluaranRecords({
      tanggal: "2026-04-02",
      kategori: "Operasional",
      items: [
        { item: "Gas", harga: 22000, keterangan: "LPG 3kg" },
        { item: "Listrik", harga: 100000 },
      ],
      sumberData: "chatbot",
    });

    assert.match(batchId, /^BATCH-/);
    assert.equal(records.length, 2);
    assert.equal(records[0].batchId, batchId);
    assert.equal(records[1].batchId, batchId);
    assert.notEqual(records[0].idPengeluaran, records[1].idPengeluaran);
    assert.equal(records[0].keterangan, "LPG 3kg");
    assert.equal(records[1].keterangan, null);
    assert.equal(records[0].sumberData, "chatbot");
    assert.equal(records[1].sumberData, "chatbot");
  });
});
