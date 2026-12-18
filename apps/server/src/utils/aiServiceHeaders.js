export function getAIServiceHeaders() {
  const key = process.env.AI_INTERNAL_API_KEY;
  if (!key?.trim()) throw new Error("AI_INTERNAL_API_KEY belum dikonfigurasi");
  return { "Content-Type": "application/json", "X-API-Key": key };
}
