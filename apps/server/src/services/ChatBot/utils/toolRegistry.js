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
        search: { type: "string" },
        kategori: { type: "string" },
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
          description: "Tanggal transaksi YYYY-MM-DD",
        },
        namaPembeli: {
          type: "string",
          enum: ["Umum", "GoFood", "ShopeeFood"],
          default: "Umum",
        },
        items: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            properties: {
              menuId: { type: "string" },
              quantity: {
                type: "integer",
                minimum: 1,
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
          description: "Tanggal transaksi YYYY-MM-DD",
        },
        kategori: {
          type: "string",
          enum: ["Umum", "GoFood", "ShopeeFood"],
          default: "Umum",
        },
        items: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            properties: {
              item: { type: "string" },
              harga: {
                type: "integer",
                minimum: 1,
              },
              keterangan: {
                type: ["string", "null"],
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
