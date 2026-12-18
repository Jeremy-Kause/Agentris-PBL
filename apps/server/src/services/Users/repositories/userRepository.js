import prisma from '../../../utils/prisma.js'

export const findLatestUser = () => {
  return prisma.user.findFirst({
    orderBy: { id: 'desc' },
    select: { id: true },
  })
}

export const findAllUsers = () => {
  return prisma.user.findMany({
    orderBy: { id: 'asc' },
    select: { id: true, nama: true, email: true, role: true, createdAt: true },
  })
}

export const findUserByEmail = (email) => {
  return prisma.user.findUnique({
    where: { email },
  })
}

export const findUserById = (id) => {
  return prisma.user.findUnique({
    where: { id },
  })
}

export const createUser = (data) => {
  return prisma.user.create({ data })
}
