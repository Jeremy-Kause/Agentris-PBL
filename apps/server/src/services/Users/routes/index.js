import express from 'express'
import authenticateToken, { authorizeRole } from '../../../middlewares/auth.js'
import validate from '../../../middlewares/validate.js'
import { createUserSchema } from '../validation/schema.js'
import { createStaff, getMe, getUsers } from '../controller/userController.js'

const router = express.Router()

router.get('/auth/me', authenticateToken, getMe)
router.get('/users', authenticateToken, authorizeRole('owner'), getUsers)
router.post(
  '/users',
  authenticateToken,
  authorizeRole('owner'),
  validate(createUserSchema),
  createStaff,
)

export default router
