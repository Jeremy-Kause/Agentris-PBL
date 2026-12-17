-- Normalize any legacy non-canonical sumber_pesanan values to official channels
UPDATE "penjualan"
SET "sumber_pesanan" = CASE
  WHEN LOWER(TRIM("sumber_pesanan")) = 'gofood' THEN 'GoFood'
  WHEN LOWER(TRIM("sumber_pesanan")) = 'shopeefood' THEN 'ShopeeFood'
  ELSE 'Umum'
END
WHERE "sumber_pesanan" NOT IN ('Umum', 'GoFood', 'ShopeeFood');
