import crypto from 'crypto';
import { logError, logInfo, logWarn } from '../utils/logger.js';

export function requestLogger(req, res, next) {
  const requestId = crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  const startedAt = process.hrtime.bigint();
  let logged = false;

  const logCompletion = (event, aborted) => {
    if (logged) {
      return;
    }
    logged = true;
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const status = aborted ? 499 : res.statusCode;
    const fields = {
      requestId,
      method: req.method,
      path: req.originalUrl,
      status,
      durationMs: Math.round(durationMs * 100) / 100
    };
    if (status >= 500) {
      logError(event, fields);
    } else if (status >= 400) {
      logWarn(event, fields);
    } else {
      logInfo(event, fields);
    }
  };

  res.on('finish', () => logCompletion('request_completed', false));
  res.on('close', () => {
    if (!res.writableFinished) {
      logCompletion('request_aborted', true);
    }
  });
  next();
}

export default requestLogger;
