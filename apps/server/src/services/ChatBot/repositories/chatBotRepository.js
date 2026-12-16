import prisma from "../../../utils/prisma.js";

export const createChatLog = (data) => {
  return prisma.chatLog.create({ data });
};

export const findChatByActionId = (actionId, userId) => {
  return prisma.chatLog.findFirst({
    where: {
      actionId,
      userId,
    },
  });
};

export const findActiveMenus = ({ search, kategori } = {}) => {
  return prisma.menu.findMany({
    where: {
      aktif: true,
      ...(search
        ? {
            namaMenu: {
              contains: search,
              mode: "insensitive",
            },
          }
        : {}),
      ...(kategori ? { kategori } : {}),
    },
    select: {
      idMenu: true,
      namaMenu: true,
      kategori: true,
      harga: true,
    },
    orderBy: {
      namaMenu: "asc",
    },
  });
};

export const findActiveMenusByIds = (menuIds) => {
  return prisma.menu.findMany({
    where: {
      aktif: true,
      idMenu: {
        in: menuIds,
      },
    },
    select: {
      idMenu: true,
      namaMenu: true,
      kategori: true,
      harga: true,
    },
  });
};
