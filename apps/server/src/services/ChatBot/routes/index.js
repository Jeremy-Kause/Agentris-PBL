import express from 'express'
import { sendMessage, getChatHistory } from '../controller/chatMessageController.js'
import { confirmAction } from '../controller/chatConfirmationController.js'
import { getToolsManifest, executeReadTool } from '../controller/chatToolsController.js'
import { authenticateToken, authorizeRole } from '../../../middlewares/auth.js'
import { authenticateInternalApiKey } from '../../../middlewares/internalAuth.js'
import {
  chatMessageSchema,
  chatConfirmSchema,
  chatHistoryQuerySchema,
  toolExecuteSchema,
} from '../validation/schema.js'
import validate, { validateQuery } from '../../../middlewares/validate.js'

const router = express.Router()

// USER ENDPOINTS

router.post(
  '/chat',
  authenticateToken,
  authorizeRole('owner', 'staff'),
  validate(chatMessageSchema),
  sendMessage,
)

router.post(
  '/chat/confirm',
  authenticateToken,
  authorizeRole('owner', 'staff'),
  validate(chatConfirmSchema),
  confirmAction,
)

router.get(
  '/chat/history',
  authenticateToken,
  authorizeRole('owner', 'staff'),
  validateQuery(chatHistoryQuerySchema),
  getChatHistory,
)

// INTERNAL AI ENDPOINTS

router.get('/chat/tools', authenticateInternalApiKey, getToolsManifest)

router.post(
  '/chat/tools/execute',
  authenticateInternalApiKey,
  validate(toolExecuteSchema),
  executeReadTool,
)

export default router
