import prisma from '../../../utils/prisma.js'

export const createChatLog = (data) => {
  return prisma.chatLog.create({ data })
}

export const findChatByActionId = (actionId) => {
  return prisma.chatLog.findUnique({
    where: {
      actionId,
    },
  })
}

// Status hanya berpindah jika status lamanya masih sama, supaya satu draft tidak diproses dua kali.
export const updateChatConfirmationStatus = async (
  actionId,
  fromStatus,
  toStatus,
  data = {},
) => {
  const { count } = await prisma.chatLog.updateMany({
    where: {
      actionId,
      statusKonfirmasi: fromStatus,
    },
    data: {
      ...data,
      statusKonfirmasi: toStatus,
    },
  })

  return count === 1
}

export const findChatHistory = (userId, { skip, take }) => {
  return prisma.chatLog.findMany({
    where: {
      userId,
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip,
    take,
  })
}

export const countChatLogs = (userId) => {
  return prisma.chatLog.count({
    where: {
      userId,
    },
  })
}
