import { CHANNELS, DEFAULT_CHANNEL, SUMBER_DATA } from "../../../utils/channels.js";

const tools = [
    {
    name: "get_recap",
    type: "read",
    requiresConfirmation: false,
    allowedRoles: ["owner", "staff"],
    description:
      "Mengambil rekap keuangan, pemasukan, pengeluaran, sisa pemasukan, menu terlaris, dan sentimen berdasarkan data resmi database.",
    parameters: {
      type: "object",
      properties: {
        metric: {
          type: "string",
          enum: [
            "ringkasan",
            "pemasukan",
            "pengeluaran",
            "untung_kotor",
            "top_menu",
            "sentimen",
          ],
        },
        period: {
          type: "string",
          enum: [
            "hari",
            "minggu",
            "bulan",
            "tahun",
            "custom",
          ],
        },
        startDate: {
          type: "string",
          description: "Tanggal awal YYYY-MM-DD",
        },
        endDate: {
          type: "string",
          description: "Tanggal akhir YYYY-MM-DD",
        },
      },
      required: ["metric", "period"],
      additionalProperties: false,
    },
  },
  {
    name: "get_menus",
    type: "read",
    requiresConfirmation: false,
    allowedRoles: ["owner", "staff"],
    description:
      "Mengambil daftar menu beserta ID, nama, kategori, dan harga resmi.",
    parameters: {
      type: "object",
      properties: {
        search: {
          type: "string",
          description:
            "Kata kunci nama menu (opsional; kosongkan untuk mengambil seluruh menu aktif).",
        },
        kategori: {
          type: "string",
          description: "Nama kategori menu persis (opsional).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_transactions",
    type: "read",
    requiresConfirmation: false,
    allowedRoles: ["owner", "staff"],
    description:
      "Mengambil ringkasan saldo (pemasukan, pengeluaran, selisih), jumlah nota, menu terlaris, dan daftar transaksi pada rentang tanggal tertentu.",
    parameters: {
      type: "object",
      properties: {
        startDate: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Tanggal awal periode format YYYY-MM-DD (inklusif, opsional).",
        },
        endDate: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Tanggal akhir periode format YYYY-MM-DD (inklusif, opsional).",
        },
        tipe: {
          type: "string",
          enum: ["semua", "pemasukan", "pengeluaran"],
          default: "semua",
          description: "Filter jenis rincian transaksi (default semua).",
        },
        sumberData: {
          type: "string",
          enum: [...SUMBER_DATA],
          description: "Filter sumber data transaksi (opsional).",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          default: 20,
          description: "Jumlah maksimum rincian transaksi yang dikembalikan (1-50, default 20).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_sentiment_summary",
    type: "read",
    requiresConfirmation: false,
    allowedRoles: ["owner", "staff"],
    description:
      "Mengambil ringkasan sentimen ulasan pelanggan (positif, netral, negatif, persentase, sentimen dominan, dan rata-rata rating) pada rentang tanggal tertentu.",
    parameters: {
      type: "object",
      properties: {
        startDate: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Tanggal awal ulasan format YYYY-MM-DD (inklusif, opsional).",
        },
        endDate: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Tanggal akhir ulasan format YYYY-MM-DD (inklusif, opsional).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "create_penjualan",
    type: "write",
    requiresConfirmation: true,
    allowedRoles: ["owner", "staff"],
    targetEndpoint: "POST /api/penjualan",
    description:
      "Membuat draft penjualan. Wajib memanggil get_menus terlebih dahulu untuk mendapatkan menuId resmi.",
    parameters: {
      type: "object",
      properties: {
        tanggal: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Tanggal transaksi format YYYY-MM-DD",
        },
        sumberPesanan: {
          type: "string",
          enum: [...CHANNELS],
          default: DEFAULT_CHANNEL,
          description: "Sumber pesanan: Umum, GoFood, atau ShopeeFood (default Umum)",
        },
        items: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            properties: {
              menuId: {
                type: "string",
                description: "ID resmi menu dari hasil get_menus",
              },
              quantity: {
                type: "integer",
                minimum: 1,
                description: "Jumlah porsi terjual (bilangan bulat minimal 1)",
              },
            },
            required: ["menuId", "quantity"],
            additionalProperties: false,
          },
        },
      },
      required: ["tanggal", "items"],
      additionalProperties: false,
    },
  },
  {
    name: "create_pengeluaran",
    type: "write",
    requiresConfirmation: true,
    allowedRoles: ["owner", "staff"],
    targetEndpoint: "POST /api/pengeluaran",
    description:
      "Membuat draft pengeluaran tanpa langsung menyimpan ke database.",
    parameters: {
      type: "object",
      properties: {
        tanggal: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Tanggal transaksi format YYYY-MM-DD",
        },
        kategori: {
          type: "string",
          enum: [...CHANNELS],
          default: DEFAULT_CHANNEL,
          description: "Kanal pengeluaran (default Umum)",
        },
        items: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            properties: {
              item: {
                type: "string",
                description: "Nama barang atau pengeluaran",
              },
              harga: {
                type: "integer",
                minimum: 1,
                description: "Total harga dalam Rupiah (bilangan bulat minimal 1)",
              },
              keterangan: {
                type: ["string", "null"],
                description: "Catatan tambahan pengeluaran (opsional)",
              },
            },
            required: ["item", "harga"],
            additionalProperties: false,
          },
        },
      },
      required: ["tanggal", "items"],
      additionalProperties: false,
    },
  },
];

export function getToolsManifest() {
  return {
    version: "1.0",
    executeEndpoint: "/api/chat/tools/execute",
    tools: structuredClone(tools),
  };
}

export function getToolByName(name) {
  const tool = tools.find((item) => item.name === name);

  return tool ? structuredClone(tool) : null;
}
