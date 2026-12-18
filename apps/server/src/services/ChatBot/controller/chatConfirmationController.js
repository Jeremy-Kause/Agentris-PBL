import response from '../../../utils/response.js'
import {
  AuthorizationError,
  ClientError,
  ConflictError,
  InvariantError,
  NotFoundError,
} from '../../../exceptions/index.js'
import { assertToolAccess } from '../utils/toolRegistry.js'
import {
  describeDraft,
  editableFields,
  formatConfirmationReply,
  getDraftExpiry,
} from '../utils/draftFormatter.js'
import { prepareEditedPayload } from '../utils/writeDraftBuilder.js'
import {
  executeExpenseWrite,
  executeIncomeWrite,
} from '../utils/writeToolExecutor.js'
import {
  findChatByActionId,
  updateChatConfirmationStatus,
} from '../repositories/chatBotRepository.js'
import { findMenusByIds } from '../../Menus/repositories/menuRepository.js'
import { createPengeluaran } from '../../Catatan/repositories/pengeluaranRepository.js'
import { createPenjualan } from '../../Catatan/repositories/penjualanRepository.js'

const resolveDependencies = (dependencies = {}) => ({
  ...dependencies,
  findChatByActionId: dependencies.findChatByActionId ?? findChatByActionId,
  updateChatConfirmationStatus:
    dependencies.updateChatConfirmationStatus ?? updateChatConfirmationStatus,
  findActiveMenusByIds:
    dependencies.findActiveMenusByIds ??
    ((ids) => findMenusByIds(ids, { onlyActive: true })),
  createPengeluaran: dependencies.createPengeluaran ?? createPengeluaran,
  createPenjualan: dependencies.createPenjualan ?? createPenjualan,
  now: dependencies.now ?? Date.now,
})

async function buildConfirmedDraft(draft, edit, userRole, deps) {
  if (edit === undefined || edit === null) {
    if (draft.payload?.unknownItems?.length) {
      throw new InvariantError(
        'Masih ada menu yang belum dikenali. Pilih menu yang sesuai atau hapus item tersebut.',
      )
    }

    return draft
  }

  let prepared

  try {
    prepared = await prepareEditedPayload(draft.tool, edit, userRole, deps)
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw new InvariantError(
        'Ada menu yang sudah tidak tersedia. Pilih menu lain, lalu simpan lagi.',
      )
    }

    if (error instanceof ClientError) {
      throw new InvariantError(
        'Isian draft belum lengkap. Periksa lagi item, jumlah, dan harganya.',
      )
    }

    throw error
  }

  // Total yang dilihat pengguna harus sama dengan hitungan server.
  if (prepared.total !== edit.total) {
    throw new ConflictError(
      'Harga menu sudah berubah. Periksa lagi totalnya, lalu simpan ulang.',
    )
  }

  const edited =
    editableFields(draft.tool, prepared) !==
    editableFields(draft.tool, draft.payload)

  return {
    ...draft,
    ...describeDraft(draft.tool, prepared),
    payload: prepared,
    ...(edited && {
      edited: true,
      originalPayload: draft.originalPayload ?? draft.payload,
    }),
  }
}

/**
 * Factory handler konfirmasi aksi draft chat dengan injeksi dependensi untuk pengujian.
 */
export function createChatConfirmationHandlers(dependencies = {}) {
  const deps = resolveDependencies(dependencies)

  const confirmAction = async (req, res) => {
    const { actionId, decision, payload: edit } = req.body
    const userId = req.user.id
    const userRole = req.user.role

    const log = await deps.findChatByActionId(actionId)

    if (!log || log.responseType !== 'confirmation' || !log.draftPayload) {
      throw new NotFoundError('Draft tidak ditemukan atau sudah kedaluwarsa')
    }

    if (log.userId !== userId) {
      throw new AuthorizationError('Draft bukan milik pengguna ini')
    }

    const draft = log.draftPayload

    try {
      assertToolAccess(draft.tool, {
        type: 'write',
        userRole,
        requiresConfirmation: true,
      })
    } catch (error) {
      if (error instanceof ClientError) {
        throw new AuthorizationError('Akses tool ditolak')
      }
      throw error
    }

    if (log.statusKonfirmasi !== 'pending') {
      throw new ConflictError('Draft sudah atau sedang diproses')
    }

    if (deps.now() >= getDraftExpiry(log)) {
      throw new NotFoundError('Draft tidak ditemukan atau sudah kedaluwarsa')
    }

    if (decision === 'rejected') {
      const rejected = await deps.updateChatConfirmationStatus(
        actionId,
        'pending',
        'rejected',
      )

      if (!rejected) {
        throw new ConflictError('Draft sudah diproses')
      }

      return response(res, 200, 'Aksi dibatalkan', {
        actionId,
        tool: draft.tool,
        status: 'rejected',
        reply: 'Baik, transaksi tidak jadi dicatat.',
        result: null,
      })
    }

    const finalDraft = await buildConfirmedDraft(draft, edit, userRole, deps)

    const locked = await deps.updateChatConfirmationStatus(
      actionId,
      'pending',
      'processing',
      finalDraft === draft ? {} : { draftPayload: finalDraft },
    )

    if (!locked) {
      throw new ConflictError('Draft sudah diproses')
    }

    const lockedDraft = {
      ...finalDraft,
      actionId,
      userId: log.userId,
      status: 'processing',
    }

    let result

    try {
      switch (lockedDraft.tool) {
        case 'create_pengeluaran':
          result = await executeExpenseWrite(
            lockedDraft,
            userId,
            userRole,
            deps,
          )
          break

        case 'create_penjualan':
          result = await executeIncomeWrite(
            lockedDraft,
            userId,
            userRole,
            deps,
          )
          break

        default:
          throw new Error('WRITE tool belum diimplementasikan')
      }
    } catch (error) {
      try {
        await deps.updateChatConfirmationStatus(actionId, 'processing', 'failed')
      } catch (updateError) {
        console.error('Gagal menandai draft chat gagal', updateError)
      }

      throw error
    }

    const refTransaksiId =
      lockedDraft.tool === 'create_penjualan'
        ? result.idTransaksi
        : (result[0]?.batchId ?? result[0]?.idPengeluaran ?? null)

    // Transaksi sudah tersimpan; kegagalan mencatat status tidak membatalkannya.
    try {
      await deps.updateChatConfirmationStatus(actionId, 'processing', 'approved', {
        refTransaksiId,
      })
    } catch (error) {
      console.error('Gagal menandai draft chat disetujui', error)
    }

    const { reply, resultSummary } = formatConfirmationReply(
      lockedDraft.tool,
      lockedDraft.payload,
      result,
    )

    return response(res, 201, 'Aksi dari chat berhasil dijalankan', {
      actionId,
      tool: lockedDraft.tool,
      status: 'approved',
      summary: lockedDraft.summary,
      reply,
      result: resultSummary,
    })
  }

  return { confirmAction }
}

export const { confirmAction } = createChatConfirmationHandlers()
