import { z } from 'zod';
import { ROLES } from '../constants/index.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';
import { askDhartiAI } from '../services/ai.service.js';

const messagesSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(2000),
  })).min(1).max(12),
});

export const chatWithDhartiAI = asyncHandler(async (req, res) => {
  const parsed = messagesSchema.safeParse(req.body);
  if (!parsed.success) throw new ApiError(400, 'Send up to 12 recent chat messages, each under 2,000 characters.');
  if (parsed.data.messages.at(-1).role !== 'user') throw new ApiError(400, 'The latest chat message must be from the user.');
  const role = Object.values(ROLES).includes(req.user?.role) ? req.user.role : 'GUEST';
  const answer = await askDhartiAI({ messages: parsed.data.messages, role });
  return sendSuccess(res, { message: 'DHARTI AI replied', data: { answer } });
});
