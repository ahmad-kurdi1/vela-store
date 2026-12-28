import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { httpError } from '../utils/http.js';
import { isPlainObject } from '../utils/validation.js';

const DEFAULT_EXPIRES_IN = '1h';
const JWT_ALGORITHM = 'HS256';
const MIN_SECRET_LENGTH = 16;
const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 200;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function digest(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function safeEqual(left, right) {
  return crypto.timingSafeEqual(digest(left), digest(right));
}

function readAdminConfig() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const passwordHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
  const plainPassword = process.env.ADMIN_PASSWORD || '';
  const secret = process.env.JWT_SECRET || '';
  if (!email || (!passwordHash && !plainPassword)) {
    throw httpError(500, 'AUTH_NOT_CONFIGURED', 'Admin credentials are not configured.');
  }
  if (secret.length < MIN_SECRET_LENGTH) {
    throw httpError(500, 'AUTH_NOT_CONFIGURED', 'JWT_SECRET is not configured.');
  }
  const expiresIn = (process.env.JWT_EXPIRES_IN || DEFAULT_EXPIRES_IN).trim() || DEFAULT_EXPIRES_IN;
  return { email, passwordHash, plainPassword, secret, expiresIn };
}

async function verifyPassword(password, config) {
  if (config.passwordHash) {
    try {
      return await bcrypt.compare(password, config.passwordHash);
    } catch {
      return false;
    }
  }
  return safeEqual(password, config.plainPassword);
}

function parseCredentials(body) {
  if (!isPlainObject(body)) {
    throw httpError(400, 'INVALID_AUTH_REQUEST', 'Request body must be a JSON object.');
  }
  const { email, password } = body;
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw httpError(400, 'INVALID_AUTH_REQUEST', 'email and password must be strings.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (
    !normalizedEmail
    || normalizedEmail.length > MAX_EMAIL_LENGTH
    || !EMAIL_PATTERN.test(normalizedEmail)
  ) {
    throw httpError(400, 'INVALID_AUTH_REQUEST', 'A valid email address is required.');
  }
  if (!password || password.length > MAX_PASSWORD_LENGTH) {
    throw httpError(400, 'INVALID_AUTH_REQUEST', 'password is required.');
  }
  return { email: normalizedEmail, password };
}

export async function login(req, res) {
  const credentials = parseCredentials(req.body);
  const config = readAdminConfig();
  const emailMatches = safeEqual(credentials.email, config.email);
  const passwordMatches = await verifyPassword(credentials.password, config);
  if (!emailMatches || !passwordMatches) {
    throw httpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }
  const token = jwt.sign(
    { sub: config.email, email: config.email, role: 'admin' },
    config.secret,
    { algorithm: JWT_ALGORITHM, expiresIn: config.expiresIn }
  );
  const decoded = jwt.decode(token);
  res.json({
    token,
    tokenType: 'Bearer',
    expiresIn: decoded.exp - decoded.iat,
    expiresAt: new Date(decoded.exp * 1000).toISOString(),
    admin: { email: config.email }
  });
}
