import { Router } from 'express';
import { login } from '../controllers/authController.js';
import { loginRateLimiter } from '../middleware/rateLimit.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();

router.post('/login', loginRateLimiter, asyncHandler(login));

export default router;
