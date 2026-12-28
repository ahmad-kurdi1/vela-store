import { v2 as cloudinary } from 'cloudinary';
import { httpError } from '../utils/http.js';
import { logError } from '../utils/logger.js';

const UPLOAD_FOLDER = 'vela-store/products';

function getCloudinaryConfig() {
  const cloudName = typeof process.env.CLOUDINARY_CLOUD_NAME === 'string'
    ? process.env.CLOUDINARY_CLOUD_NAME.trim()
    : '';
  const apiKey = typeof process.env.CLOUDINARY_API_KEY === 'string'
    ? process.env.CLOUDINARY_API_KEY.trim()
    : '';
  const apiSecret = typeof process.env.CLOUDINARY_API_SECRET === 'string'
    ? process.env.CLOUDINARY_API_SECRET.trim()
    : '';
  if (!cloudName || !apiKey || !apiSecret) {
    throw httpError(500, 'UPLOAD_NOT_CONFIGURED', 'Image upload service is not configured.');
  }
  return { cloudName, apiKey, apiSecret };
}

function normalizeUpstreamError(rawError) {
  if (!rawError || typeof rawError !== 'object') {
    return { message: typeof rawError === 'string' ? rawError : '' };
  }
  // Cloudinary callbacks usually receive the error directly, but some SDK
  // paths and the promise API wrap it as { error: { ... } }.
  if (
    rawError.error
    && typeof rawError.error === 'object'
    && rawError.message === undefined
    && rawError.http_code === undefined
  ) {
    return rawError.error;
  }
  return rawError;
}

function readErrorStatus(error) {
  const candidates = [error.http_code, error.status, error.statusCode];
  for (const value of candidates) {
    const parsed = Number(value);
    if (Number.isInteger(parsed) && parsed >= 400 && parsed <= 599) {
      return parsed;
    }
  }
  return null;
}

function mapCloudinaryError(error) {
  const upstreamStatus = readErrorStatus(error);
  const errorCode = typeof error.code === 'string' ? error.code : '';
  const message = typeof error.message === 'string' ? error.message : '';

  if (upstreamStatus === 401 || upstreamStatus === 403) {
    return {
      status: 500,
      code: 'UPLOAD_CONFIG_ERROR',
      message: 'Image upload service rejected the configured credentials.'
    };
  }
  if (upstreamStatus === 400 || upstreamStatus === 413 || upstreamStatus === 422) {
    return {
      status: upstreamStatus === 413 ? 413 : 400,
      code: upstreamStatus === 413 ? 'IMAGE_TOO_LARGE' : 'INVALID_IMAGE',
      message: 'The image could not be processed.'
    };
  }
  if (upstreamStatus === 429) {
    return {
      status: 503,
      code: 'UPLOAD_SERVICE_UNAVAILABLE',
      message: 'Image upload service is temporarily unavailable.'
    };
  }
  if (
    upstreamStatus === 499
    || errorCode === 'ETIMEDOUT'
    || errorCode === 'ECONNABORTED'
    || /timeout/i.test(message)
  ) {
    return {
      status: 504,
      code: 'UPLOAD_TIMEOUT',
      message: 'Image upload service timed out.'
    };
  }
  // Genuine upstream/network failures (Cloudinary 5xx, connection errors).
  return {
    status: 502,
    code: 'UPLOAD_FAILED',
    message: 'Could not upload image to Cloudinary.'
  };
}

function logUploadError(req, error, mapped) {
  const safeError = error && typeof error === 'object' ? error : {};
  logError('upload_failed', {
    requestId: req && req.requestId,
    errorName: typeof safeError.name === 'string' ? safeError.name : undefined,
    errorCode: safeError.code ?? safeError.error_code,
    upstreamStatus: safeError.http_code ?? safeError.status,
    errorMessage: typeof safeError.message === 'string' ? safeError.message : undefined,
    responseStatus: mapped.status,
    responseCode: mapped.code
  });
}

function uploadBuffer(buffer, config) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const settle = (error, result) => {
      if (settled) {
        return;
      }
      settled = true;
      if (error) {
        reject(error);
        return;
      }
      resolve(result);
    };

    let stream;
    try {
      cloudinary.config({
        cloud_name: config.cloudName,
        api_key: config.apiKey,
        api_secret: config.apiSecret,
        secure: true
      });
      stream = cloudinary.uploader.upload_stream(
        {
          folder: UPLOAD_FOLDER,
          resource_type: 'image'
        },
        (error, result) => {
          if (error) {
            settle(error);
            return;
          }
          settle(null, result);
        }
      );
    } catch (error) {
      settle(error);
      return;
    }

    if (!stream || typeof stream.on !== 'function' || typeof stream.end !== 'function') {
      settle(new Error('Cloudinary upload stream could not be created.'));
      return;
    }

    stream.on('error', (error) => settle(error));
    try {
      stream.end(buffer);
    } catch (error) {
      settle(error);
    }
  });
}

export async function uploadImage(req, res) {
  if (!req.file || !Buffer.isBuffer(req.file.buffer)) {
    throw httpError(400, 'FILE_REQUIRED', 'An image file is required.');
  }

  let config;
  try {
    config = getCloudinaryConfig();
  } catch (error) {
    logUploadError(req, error, {
      status: error && error.status ? error.status : 500,
      code: error && error.code ? error.code : 'UPLOAD_NOT_CONFIGURED'
    });
    throw error;
  }

  let result;
  try {
    result = await uploadBuffer(req.file.buffer, config);
  } catch (rawError) {
    const error = normalizeUpstreamError(rawError);
    const mapped = mapCloudinaryError(error);
    logUploadError(req, error, mapped);
    throw httpError(mapped.status, mapped.code, mapped.message);
  }

  if (
    !result
    || typeof result.secure_url !== 'string'
    || !result.secure_url
    || typeof result.public_id !== 'string'
    || !result.public_id
  ) {
    const mapped = {
      status: 502,
      code: 'UPLOAD_FAILED',
      message: 'Image upload returned an unexpected response.'
    };
    logUploadError(req, {
      name: 'UnexpectedUploadResponse',
      code: 'INVALID_UPLOAD_RESPONSE',
      message: 'Cloudinary response did not include secure_url and public_id.'
    }, mapped);
    throw httpError(mapped.status, mapped.code, mapped.message);
  }

  res.json({ url: result.secure_url, publicId: result.public_id });
}
