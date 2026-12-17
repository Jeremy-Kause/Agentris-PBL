import Joi from "joi";

export const chatMessageSchema = Joi.object({
  text: Joi.string().trim().min(1).max(500).required(),
});

export const chatConfirmSchema = Joi.object({
  actionId: Joi.string().trim().min(1).max(36).required(),
  decision: Joi.string().valid("approved", "rejected").required(),
});

export const toolExecuteSchema = Joi.object({
  tool: Joi.string().trim().min(1).required(),
  arguments: Joi.object().default({}),
  userRole: Joi.string().valid("owner", "staff").default("staff"),
});
