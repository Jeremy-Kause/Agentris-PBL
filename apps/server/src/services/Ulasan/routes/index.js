import express from 'express'
import authenticateToken, { authorizeRole } from '../../../middlewares/auth.js'
import validate, { validateQuery } from '../../../middlewares/validate.js'
import { addUlasanSchema, ulasanQuerySchema } from '../validation/schema.js'
import { addUlasan, deleteUlasan, getUlasan } from '../controller/ulasanController.js'

const router = express.Router()

router.get('/ulasan', authenticateToken, validateQuery(ulasanQuerySchema), getUlasan)
router.post('/ulasan', authenticateToken, validate(addUlasanSchema), addUlasan)
router.delete('/ulasan/:id', authenticateToken, authorizeRole('owner'), deleteUlasan)

export default router
