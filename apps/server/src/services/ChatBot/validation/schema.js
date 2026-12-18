import Joi from "joi";

export const chatMessageSchema = Joi.object({
  text: Joi.string().trim().min(1).max(500).required(),
});

export const chatConfirmSchema = Joi.object({
  actionId: Joi.string().trim().min(1).max(36).required(),
  decision: Joi.string().valid("approved", "rejected").required(),
  // Draft hasil edit pengguna. Isinya divalidasi ulang di controller sesuai jenis draft.
  payload: Joi.object({
    total: Joi.number().integer().min(0).required(),
  })
    .unknown(true)
    .optional(),
});

export const chatHistoryQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
});

export const toolExecuteSchema = Joi.object({
  tool: Joi.string().trim().min(1).required(),
  arguments: Joi.object().default({}),
  userRole: Joi.string().valid("owner", "staff").default("staff"),
});
