import Joi from 'joi'

// Dipakai untuk akun staf (POST /api/users) dan akun pemilik dari seed.
export const createUserSchema = Joi.object({
  nama: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().trim().lowercase().email().max(150).required(),
  password: Joi.string().min(8).max(100).required(),
})
