import jwt from 'jsonwebtoken';
import { httpError } from '../utils/http.js';

const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;
const JWT_ALGORITHM = 'HS256';
const MIN_SECRET_LENGTH = 16;

function unauthorizedHeader(res) {
  res.set('WWW-Authenticate', 'Bearer realm="vela-admin"');
}

export function requireAdmin(req, res, next) {
  try {
    const secret = process.env.JWT_SECRET || '';
    if (secret.length < MIN_SECRET_LENGTH) {
      throw httpError(500, 'AUTH_NOT_CONFIGURED', 'JWT_SECRET is not configured.');
    }
    const header = req.headers.authorization;
    if (typeof header !== 'string' || !header.trim()) {
      throw httpError(401, 'AUTH_REQUIRED', 'Authorization header with a Bearer token is required.');
    }
    const match = BEARER_PATTERN.exec(header.trim());
    if (!match) {
      throw httpError(401, 'INVALID_TOKEN', 'Authorization header must use the Bearer scheme.');
    }
    let payload;
    try {
      payload = jwt.verify(match[1], secret, { algorithms: [JWT_ALGORITHM] });
    } catch (error) {
      if (error && error.name === 'TokenExpiredError') {
        throw httpError(401, 'TOKEN_EXPIRED', 'Token has expired.');
      }
      throw httpError(401, 'INVALID_TOKEN', 'Token is invalid.');
    }
    if (
      !payload
      || typeof payload !== 'object'
      || payload.role !== 'admin'
      || typeof payload.sub !== 'string'
      || !payload.sub
    ) {
      throw httpError(401, 'INVALID_TOKEN', 'Token is invalid.');
    }
    req.admin = { email: payload.sub, role: payload.role };
    next();
  } catch (error) {
    if (error && error.status === 401) {
      unauthorizedHeader(res);
    }
    next(error);
  }
}

export default requireAdmin;
