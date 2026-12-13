import express from 'express'
import authenticateToken from '../../../middlewares/auth.js'
import { validateQuery } from '../../../middlewares/validate.js'
import { dashboardQuerySchema } from '../validation/schema.js'
import { getDashboard } from '../controller/dashboardController.js'

const router = express.Router()

router.get('/dashboard', authenticateToken, validateQuery(dashboardQuerySchema), getDashboard)

export default router
