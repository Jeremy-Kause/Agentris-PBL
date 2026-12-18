import { generatePrefixedId } from '../../../utils/idGenerator.js'

// Dipakai jika AI Service versi lama belum mengirim intent.
const TOOL_INTENTS = {
  create_penjualan: 'pemasukan',
  create_pengeluaran: 'pengeluaran',
}

/**
 * Mengekstrak intent dan confidence dari respons AI Service untuk log chat.
 */
export function readClassification(aiResult) {
  const intent =
    typeof aiResult?.intent === 'string' && aiResult.intent
      ? aiResult.intent.slice(0, 30)
      : (TOOL_INTENTS[aiResult?.tool?.name] ?? null)

  const confidence =
    typeof aiResult?.confidence === 'number' &&
    aiResult.confidence >= 0 &&
    aiResult.confidence <= 1
      ? aiResult.confidence
      : null

  return { intent, confidence }
}

/**
 * Menyimpan log percakapan tanpa menggagalkan balasan ke pengguna jika DB error.
 */
export async function saveChatLog(createChatLogFn, data) {
  try {
    await createChatLogFn(data)
  } catch (error) {
    console.error('Gagal menyimpan chat_logs', error)
  }
}

/**
 * Menyimpan draft konfirmasi dengan actionId unik, retry jika terjadi tabrakan P2002.
 */
export async function createDraftLog(createChatLogFn, data) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await createChatLogFn({
        ...data,
        actionId: generatePrefixedId('ACT'),
      })
    } catch (error) {
      if (error?.code !== 'P2002' || attempt >= 3) {
        throw error
      }
    }
  }
}
