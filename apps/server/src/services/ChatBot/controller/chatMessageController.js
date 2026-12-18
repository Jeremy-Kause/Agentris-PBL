import response from '../../../utils/response.js'
import { getTodayWib } from '../../../utils/date.js'
import {
  ClientError,
  GatewayTimeoutError,
  ServiceUnavailableError,
} from '../../../exceptions/index.js'
import {
  AI_ERROR_CODES,
  AIChatClientError,
  sendChatToAI,
} from '../utils/aiChatClient.js'
import { assertToolAccess } from '../utils/toolRegistry.js'
import { prepareExpenseDraft, prepareIncomeDraft } from '../utils/writeDraftBuilder.js'
import { describeDraft, toConfirmation } from '../utils/draftFormatter.js'
import {
  createDraftLog,
  readClassification,
  saveChatLog,
} from '../utils/chatLogHelper.js'
import {
  countChatLogs,
  createChatLog,
  findChatHistory,
} from '../repositories/chatBotRepository.js'
import { findMenusByIds } from '../../Menus/repositories/menuRepository.js'

const AI_ERROR_RESPONSES = {
  [AI_ERROR_CODES.TIMEOUT]: {
    ErrorClass: GatewayTimeoutError,
    message:
      'Asisten terlalu lama menjawab. Coba kirim lagi sebentar lagi, atau catat lewat menu Catat.',
  },
  [AI_ERROR_CODES.QUOTA_EXCEEDED]: {
    ErrorClass: ServiceUnavailableError,
    message:
      'Asisten sedang terlalu banyak dipakai. Coba lagi nanti, atau catat lewat menu Catat.',
  },
  [AI_ERROR_CODES.UNAVAILABLE]: {
    ErrorClass: ServiceUnavailableError,
    message:
      'Asisten sedang tidak bisa dihubungi. Untuk sementara, catat lewat menu Catat.',
  },
}

const SERVER_ERROR_REPLY = 'Terjadi kesalahan saat memproses pesan.'

const resolveDependencies = (dependencies = {}) => ({
  ...dependencies,
  sendChatToAI: dependencies.sendChatToAI ?? sendChatToAI,
  createChatLog: dependencies.createChatLog ?? createChatLog,
  findChatHistory: dependencies.findChatHistory ?? findChatHistory,
  countChatLogs: dependencies.countChatLogs ?? countChatLogs,
  findActiveMenusByIds:
    dependencies.findActiveMenusByIds ??
    ((ids) => findMenusByIds(ids, { onlyActive: true })),
  now: dependencies.now ?? Date.now,
})

/**
 * Factory handler pesan dan riwayat chat dengan injeksi dependensi untuk pengujian.
 */
export function createChatMessageHandlers(dependencies = {}) {
  const deps = resolveDependencies(dependencies)

  const sendMessage = async (req, res) => {
    const userId = req.user.id
    const userRole = req.user.role
    const pesanUser = req.body.text.trim()
    const startedAt = deps.now()
    let classification = { intent: null, confidence: null }

    const buildLog = (data) => ({
      userId,
      pesanUser,
      ...classification,
      durasiMs: Math.max(0, Math.round(deps.now() - startedAt)),
      ...data,
    })

    const replyWithLog = async (balasanAi) => {
      await saveChatLog(
        deps.createChatLog,
        buildLog({ responseType: 'reply', balasanAi }),
      )

      return response(res, 200, 'Pesan berhasil diproses', {
        reply: balasanAi,
        confirmation: null,
      })
    }

    try {
      const aiResult = await deps.sendChatToAI({
        text: pesanUser,
        referenceDate: getTodayWib(),
        userRole,
      })

      classification = readClassification(aiResult)

      if (aiResult.type === 'reply') {
        return await replyWithLog(aiResult.reply)
      }

      if (aiResult.type === 'tool_call') {
        const { name, arguments: args } = aiResult.tool

        try {
          assertToolAccess(name, {
            type: 'write',
            userRole,
            requiresConfirmation: true,
          })
        } catch (error) {
          if (error instanceof ClientError) {
            return await replyWithLog('Tindakan tersebut tidak dapat dilakukan.')
          }
          throw error
        }

        let payload

        try {
          switch (name) {
            case 'create_pengeluaran':
              payload = prepareExpenseDraft(args, userRole)
              break

            case 'create_penjualan':
              payload = await prepareIncomeDraft(args, userRole, deps, {
                unmatchedItems: aiResult.unmatchedItems,
              })
              break

            default:
              return await replyWithLog('Tindakan belum didukung.')
          }
        } catch (error) {
          if (error instanceof ClientError) {
            return await replyWithLog(
              'Data transaksi belum valid. Mohon periksa kembali informasi transaksi Anda.',
            )
          }
          throw error
        }

        const { title, description, summary } = describeDraft(name, payload)

        const log = await createDraftLog(
          deps.createChatLog,
          buildLog({
            responseType: 'confirmation',
            statusKonfirmasi: 'pending',
            draftPayload: {
              tool: name,
              method: 'POST',
              targetEndpoint:
                name === 'create_penjualan' ? '/api/penjualan' : '/api/pengeluaran',
              title,
              description,
              summary,
              payload,
            },
            balasanAi: aiResult.reply,
          }),
        )

        return response(res, 200, 'Draft transaksi berhasil dibuat', {
          reply: aiResult.reply,
          confirmation: toConfirmation(log, deps.now()),
        })
      }

      throw new AIChatClientError(
        AI_ERROR_CODES.UNAVAILABLE,
        'Tipe respons AI tidak valid',
      )
    } catch (error) {
      if (error instanceof AIChatClientError) {
        const { ErrorClass, message } =
          AI_ERROR_RESPONSES[error.code] ??
          AI_ERROR_RESPONSES[AI_ERROR_CODES.UNAVAILABLE]

        await saveChatLog(
          deps.createChatLog,
          buildLog({
            responseType: 'error',
            status: 'gagal',
            kodeError: error.code,
            balasanAi: message,
          }),
        )

        throw new ErrorClass(message, { code: error.code })
      }

      await saveChatLog(
        deps.createChatLog,
        buildLog({
          responseType: 'error',
          status: 'gagal',
          kodeError: 'SERVER_ERROR',
          balasanAi: SERVER_ERROR_REPLY,
        }),
      )

      throw error
    }
  }

  const getChatHistory = async (req, res) => {
    const userId = req.user.id
    const page = req.validate?.page ?? 1
    const limit = req.validate?.limit ?? 20

    const [logs, total] = await Promise.all([
      deps.findChatHistory(userId, { skip: (page - 1) * limit, take: limit }),
      deps.countChatLogs(userId),
    ])

    const now = deps.now()

    return response(res, 200, 'Riwayat chat berhasil diambil', {
      chats: logs.map((log) => ({
        id: String(log.id),
        pesanUser: log.pesanUser,
        balasanAi: log.balasanAi,
        intent: log.intent,
        responseType: log.responseType,
        status: log.status,
        kodeError: log.kodeError,
        confirmation:
          log.responseType === 'confirmation' && log.draftPayload
            ? toConfirmation(log, now)
            : null,
        createdAt: new Date(log.createdAt).toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  }

  return { sendMessage, getChatHistory }
}

export const { sendMessage, getChatHistory } = createChatMessageHandlers()
