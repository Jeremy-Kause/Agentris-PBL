import { timingSafeEqual } from "node:crypto";
import response from "../../../utils/response.js";

export function authenticateInternalApiKey(req, res, next) {
  const expectedKey = process.env.AI_INTERNAL_API_KEY;
  const providedKey = req.get("X-API-Key");

  // Menolak akses jika konfigurasi belum tersedia
  if (!expectedKey || !expectedKey.trim()) {
    return response(res, 503, "Layanan internal belum dikonfigurasi");
  }

  // Memastikan API key dikirim
  if (!providedKey) {
    return response(res, 401, "Internal API Key diperlukan");
  }

  const expected = Buffer.from(expectedKey);
  const provided = Buffer.from(providedKey);

  // Membandingkan API key secara aman
  const isValid =
    expected.length === provided.length && timingSafeEqual(expected, provided);

  if (!isValid) {
    return response(res, 401, "Internal API Key tidak valid");
  }

  return next();
}
