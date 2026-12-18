import express from 'express'
import authRoutes from '../services/Authentication/routes/index.js'
import catatanRoutes from '../services/Catatan/routes/index.js'
import dashboardRoutes from '../services/Dashboard/routes/index.js'
import menuRoutes from '../services/Menus/routes/index.js'
import ulasanRoutes from '../services/Ulasan/routes/index.js'
import userRoutes from '../services/Users/routes/index.js'
import chatBotRoutes from '../services/ChatBot/routes/index.js'

const router = express.Router()

router.use('/', userRoutes)
router.use('/', authRoutes)
router.use('/', catatanRoutes)
router.use('/', dashboardRoutes)
router.use('/', menuRoutes)
router.use('/', ulasanRoutes)
router.use('/', chatBotRoutes)

export default router
