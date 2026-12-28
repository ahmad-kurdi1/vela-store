import multer from 'multer';
import { httpError } from '../utils/http.js';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const IMAGE_MIME_PATTERN = /^image\/[a-z0-9.+-]+$/i;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1
  },
  fileFilter(req, file, cb) {
    if (typeof file.mimetype !== 'string' || !IMAGE_MIME_PATTERN.test(file.mimetype.trim())) {
      cb(httpError(400, 'INVALID_FILE_TYPE', 'Only image files are allowed.'));
      return;
    }
    cb(null, true);
  }
});

const uploadSingleImage = upload.single('image');

export function productImageUpload(req, res, next) {
  uploadSingleImage(req, res, (error) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        next(httpError(413, 'FILE_TOO_LARGE', 'Image must be 5MB or smaller.'));
        return;
      }
      if (error.code === 'LIMIT_UNEXPECTED_FILE' || error.code === 'LIMIT_FILE_COUNT') {
        next(httpError(400, 'INVALID_UPLOAD', 'Upload a single image using the "image" field.'));
        return;
      }
      next(httpError(400, 'INVALID_UPLOAD', error.message || 'Invalid image upload.'));
      return;
    }
    if (error && Number.isInteger(error.status) && error.status >= 400 && error.status < 600) {
      next(error);
      return;
    }
    if (
      error
      && typeof error.message === 'string'
      && /multipart|boundary|unexpected end of form|malformed/i.test(error.message)
    ) {
      next(httpError(400, 'INVALID_UPLOAD', 'Request must be a valid multipart form upload.'));
      return;
    }
    next(error);
  });
}

export default productImageUpload;
