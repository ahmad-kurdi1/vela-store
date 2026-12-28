import { Router } from 'express';
import { asyncHandler } from '../utils/http.js';
import { requireAdmin } from '../middleware/auth.js';
import { productImageUpload } from '../middleware/upload.js';
import { uploadImage } from '../controllers/uploadController.js';

const router = Router();

router.post('/', requireAdmin, productImageUpload, asyncHandler(uploadImage));

export default router;
