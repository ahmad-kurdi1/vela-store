import rateLimit from 'express-rate-limit';

const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_LOGIN_LIMIT = 10;
const DEFAULT_ORDER_LIMIT = 30;

function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function createLimiter({ windowMs, limit, code, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res, next, options) => {
      const resetTime = req.rateLimit && req.rateLimit.resetTime;
      const retryAfterSeconds = resetTime instanceof Date
        ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
        : Math.max(1, Math.ceil(options.windowMs / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(options.statusCode).json({
        error: message,
        code,
        retryAfterSeconds
      });
    }
  });
}

export const loginRateLimiter = createLimiter({
  windowMs: positiveInteger(process.env.AUTH_RATE_LIMIT_WINDOW_MS, DEFAULT_WINDOW_MS),
  limit: positiveInteger(process.env.AUTH_RATE_LIMIT_MAX, DEFAULT_LOGIN_LIMIT),
  code: 'AUTH_RATE_LIMITED',
  message: 'Too many login attempts. Please try again later.'
});

export const orderRateLimiter = createLimiter({
  windowMs: positiveInteger(process.env.ORDER_RATE_LIMIT_WINDOW_MS, DEFAULT_WINDOW_MS),
  limit: positiveInteger(process.env.ORDER_RATE_LIMIT_MAX, DEFAULT_ORDER_LIMIT),
  code: 'ORDER_RATE_LIMITED',
  message: 'Too many order requests. Please try again later.'
});
