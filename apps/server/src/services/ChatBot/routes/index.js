import express from "express";

import {
  sendMessage,
  confirmAction,
  getToolsManifest,
  executeReadTool,
} from "../controller/chatBotController.js";

import { authenticateToken, authorizeRole } from "../../../middlewares/auth.js";

import { authenticateInternalApiKey } from "../utils/internalAuth.js";

import {
  chatMessageSchema,
  chatConfirmSchema,
  toolExecuteSchema,
} from "../validation/schema.js";

import validate from "../../../middlewares/validate.js";

const router = express.Router();

// USER ENDPOINTS

router.post(
  "/chat",
  authenticateToken,
  authorizeRole("owner", "staff"),
  validate(chatMessageSchema),
  sendMessage,
);

router.post(
  "/chat/confirm",
  authenticateToken,
  authorizeRole("owner", "staff"),
  validate(chatConfirmSchema),
  confirmAction,
);

// INTERNAL AI ENDPOINTS

router.get("/chat/tools", authenticateInternalApiKey, getToolsManifest);

router.post(
  "/chat/tools/execute",
  authenticateInternalApiKey,
  validate(toolExecuteSchema),
  executeReadTool,
);

export default router;
