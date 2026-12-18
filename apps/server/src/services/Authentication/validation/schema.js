import Joi from 'joi'

export const loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required(),
})

// Opsional karena browser mengirim refreshToken via cookie HttpOnly;
// tetap divalidasi jika client mengirim fallback melalui request body.
export const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().trim().min(1).optional(),
})
