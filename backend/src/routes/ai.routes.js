import { Router } from 'express';
import { chatWithDhartiAI } from '../controllers/ai.controller.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { optionalAuthenticate } from '../middleware/auth.js';

const router = Router();
router.post('/chat', aiLimiter, optionalAuthenticate, chatWithDhartiAI);

export default router;
