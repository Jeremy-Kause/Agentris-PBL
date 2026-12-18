import Joi from 'joi'

export const addMenuSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).required(),
  kategori: Joi.string().trim().min(1).max(50).required(),
  price: Joi.number().integer().min(0).required(),
  image: Joi.string().trim().allow('', null).optional(),
  aktif: Joi.boolean().default(true),
})

export const updateMenuSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).optional(),
  kategori: Joi.string().trim().min(1).max(50).optional(),
  price: Joi.number().integer().min(0).optional(),
  image: Joi.string().trim().allow('', null).optional(),
  aktif: Joi.boolean().optional(),
}).min(1)

export const menuQuerySchema = Joi.object({
  search: Joi.string().trim().allow('').max(150).optional(),
  kategori: Joi.string().trim().allow('').max(100).optional(),
  aktif: Joi.boolean().truthy('true').falsy('false').optional(),
})
