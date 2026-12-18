import express from 'express'
import authenticateToken, { authorizeRole } from '../../../middlewares/auth.js'
import validate, { validateQuery } from '../../../middlewares/validate.js'
import {
  addMenuSchema,
  menuQuerySchema,
  updateMenuSchema,
} from '../validation/schema.js'
import {
  addMenu,
  getAllMenu,
  getMenuByName,
  getMenuById,
  updateMenu,
  deleteMenu,
} from '../controller/menuController.js'

const router = express.Router()

router.use('/menus', authenticateToken)

router.post('/menus', authorizeRole('owner'), validate(addMenuSchema), addMenu)
router.get('/menus', validateQuery(menuQuerySchema), getAllMenu)
router.get('/menus/name/:name', getMenuByName)
router.get('/menus/:id', getMenuById)
router.put('/menus/:id', authorizeRole('owner'), validate(updateMenuSchema), updateMenu)
router.delete('/menus/:id', authorizeRole('owner'), deleteMenu)

export default router
