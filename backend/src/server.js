import './config/env.js';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { getAllowedOrigins } from './config/cors.js';
import { requestLogger } from './middleware/requestLogger.js';
import authRouter from './routes/auth.js';
import productsRouter from './routes/products.js';
import ordersRouter from './routes/orders.js';
import uploadRouter from './routes/upload.js';
import { logError, logInfo, logWarn } from './utils/logger.js';

const DEFAULT_PORT = 4000;

const allowedOrigins = getAllowedOrigins();

export const app = express();

app.disable('x-powered-by');
app.use(requestLogger);
app.use(helmet());
app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204
}));
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
  res.json({
    name: 'Vela API',
    endpoints: {
      health: '/api/health',
      login: '/api/auth/login',
      products: '/api/products',
      orders: '/api/orders',
      upload: '/api/upload'
    }
  });
});

app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'unavailable',
    database: connected ? 'connected' : 'disconnected'
  });
});

app.use('/api/auth', authRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/upload', uploadRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.', code: 'NOT_FOUND' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let payload = { error: 'Internal server error.', code };

  if (error && error.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    payload = { error: 'Request body must be valid JSON.', code };
  } else if (error && error.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    payload = { error: 'Request body is too large.', code };
  } else if (Number.isInteger(error && error.status) && error.status >= 400 && error.status < 600) {
    status = error.status;
    code = error.code || 'REQUEST_ERROR';
    payload = { error: error.message, code };
    if (error.details !== undefined) {
      payload.details = error.details;
    }
  } else if (error && error.name === 'ValidationError' && error.errors) {
    const details = Object.values(error.errors).map((entry) => ({
      field: entry.path,
      message: entry.message
    }));
    status = 400;
    code = 'VALIDATION_ERROR';
    payload = { error: 'Validation failed.', code, details };
  } else if (error && error.name === 'CastError') {
    status = 400;
    code = 'INVALID_ID';
    payload = { error: `Invalid value for ${error.path}.`, code };
  } else if (error && error.code === 11000) {
    const fields = Object.keys(error.keyValue || error.keyPattern || {});
    if (fields.includes('slug')) {
      status = 409;
      code = 'PRODUCT_EXISTS';
      payload = { error: 'A product with this ID already exists.', code };
    } else {
      status = 409;
      code = 'DUPLICATE_KEY';
      payload = {
        error: `A record with this ${fields[0] || 'value'} already exists.`,
        code
      };
    }
  }

  const logFields = {
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl,
    status,
    code,
    name: error && error.name,
    message: error && error.message
  };
  if (status >= 500) {
    logError('request_error', logFields);
  } else {
    logWarn('request_error', logFields);
  }

  res.status(status).json(payload);
});

function resolvePort(value) {
  const port = Number(value);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : DEFAULT_PORT;
}

export async function startServer() {
  const port = resolvePort(process.env.PORT);
  await connectDB(process.env.MONGODB_URI);
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => {
      logInfo('server_started', { port });
      resolve(server);
    });
    server.on('error', reject);
  });
}

const entryPath = process.argv[1] ? path.resolve(process.argv[1]).toLowerCase() : '';
const modulePath = path.resolve(fileURLToPath(import.meta.url)).toLowerCase();

if (entryPath && entryPath === modulePath) {
  startServer().catch((error) => {
    logError('server_start_failed', {
      name: error && error.name,
      message: error && error.message
    });
    process.exit(1);
  });
}

export default app;
