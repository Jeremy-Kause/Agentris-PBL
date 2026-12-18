import prisma from '../../../utils/prisma.js'

export const createRefreshToken = (data) => {
  return prisma.refreshToken.create({ data })
}

export const findRefreshTokenByHash = (tokenHash) => {
  return prisma.refreshToken.findUnique({
    where: { tokenHash },
  })
}

export const revokeRefreshTokenByHash = (tokenHash) => {
  return prisma.refreshToken.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  })
}
