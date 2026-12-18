import express from 'express'
import authenticateToken from '../../../middlewares/auth.js'
import validate, { validateQuery } from '../../../middlewares/validate.js'
import {
  addPengeluaranSchema,
  addPenjualanSchema,
  catatanListQuerySchema,
  catatanQuerySchema,
  updatePengeluaranSchema,
  updatePenjualanSchema,
} from '../validation/schema.js'
import { getAllCatatan } from '../controller/catatanController.js'
import {
  addPemasukan,
  deletePemasukan,
  getPemasukan,
  getPenjualanById,
  updatePemasukan,
} from '../controller/penjualanController.js'
import {
  addPengeluaran,
  deletePengeluaran,
  getPengeluaran,
  updatePengeluaran,
} from '../controller/pengeluaranController.js'

const router = express.Router()

router.get('/catatan', authenticateToken, validateQuery(catatanQuerySchema), getAllCatatan)

router.get('/penjualan', authenticateToken, validateQuery(catatanListQuerySchema), getPemasukan)
router.post('/penjualan', authenticateToken, validate(addPenjualanSchema), addPemasukan)
router.get('/penjualan/:id', authenticateToken, getPenjualanById)
router.put('/penjualan/:id', authenticateToken, validate(updatePenjualanSchema), updatePemasukan)
router.delete('/penjualan/:id', authenticateToken, deletePemasukan)

router.get('/pengeluaran', authenticateToken, validateQuery(catatanListQuerySchema), getPengeluaran)
router.post('/pengeluaran', authenticateToken, validate(addPengeluaranSchema), addPengeluaran)
router.put('/pengeluaran/:id', authenticateToken, validate(updatePengeluaranSchema), updatePengeluaran)
router.delete('/pengeluaran/:id', authenticateToken, deletePengeluaran)

export default router
