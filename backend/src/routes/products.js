import { Router } from 'express';
import { asyncHandler } from '../utils/http.js';
import { requireAdmin } from '../middleware/auth.js';
import {
  createProduct,
  deleteProduct,
  getProduct,
  listProducts,
  updateProduct
} from '../controllers/productsController.js';

const router = Router();

router.route('/')
  .get(asyncHandler(listProducts))
  .post(requireAdmin, asyncHandler(createProduct));

router.route('/:id')
  .get(asyncHandler(getProduct))
  .put(requireAdmin, asyncHandler(updateProduct))
  .patch(requireAdmin, asyncHandler(updateProduct))
  .delete(requireAdmin, asyncHandler(deleteProduct));

export default router;
