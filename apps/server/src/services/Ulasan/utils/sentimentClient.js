import { getAIServiceHeaders } from '../../../utils/aiServiceHeaders.js'

const SENTIMENT_TIMEOUT_MS = 8000

// Sentimen dilabeli AI Service. Jika layanan belum siap, ulasan tetap disimpan
// dengan sentimen null agar input pengguna tidak hilang.
export const analyzeSentiment = async (reviews) => {
  const baseUrl = process.env.AI_SERVICE_URL
  if (!baseUrl) return new Map()

  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/sentiment`, {
      method: 'POST',
      headers: getAIServiceHeaders(),
      redirect: 'error',
      body: JSON.stringify({
        reviews: reviews.map((r) => ({ id: r.idUlasan, text: r.isiUlasan })),
      }),
      signal: AbortSignal.timeout(SENTIMENT_TIMEOUT_MS),
    })
    if (!res.ok) return new Map()

    const body = await res.json()
    return new Map(
      (body.results ?? []).map((r) => [r.id, { sentimen: r.sentiment, confidence: r.confidence }]),
    )
  } catch {
    return new Map()
  }
}
