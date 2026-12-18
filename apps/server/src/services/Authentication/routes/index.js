import express from 'express'
import { loginRateLimiter } from '../../../middlewares/rateLimit.js'
import validate from '../../../middlewares/validate.js'
import { loginSchema, refreshTokenSchema } from '../validation/schema.js'
import { login, logout, refreshToken } from '../controller/authController.js'

const router = express.Router()

router.post('/auth/login', validate(loginSchema), loginRateLimiter, login)
router.post('/auth/refresh', validate(refreshTokenSchema), refreshToken)
router.post('/auth/logout', validate(refreshTokenSchema), logout)

export default router
