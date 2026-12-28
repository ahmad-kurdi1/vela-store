import { Router } from 'express';
import { asyncHandler } from '../utils/http.js';
import { requireAdmin } from '../middleware/auth.js';
import { orderRateLimiter } from '../middleware/rateLimit.js';
import {
  createOrder,
  deleteOrder,
  getOrder,
  listOrders,
  updateOrderStatus
} from '../controllers/ordersController.js';

const router = Router();

router.route('/')
  .get(requireAdmin, asyncHandler(listOrders))
  .post(orderRateLimiter, asyncHandler(createOrder));

router.patch('/:id/status', requireAdmin, asyncHandler(updateOrderStatus));

router.route('/:id')
  .get(requireAdmin, asyncHandler(getOrder))
  .put(requireAdmin, asyncHandler(updateOrderStatus))
  .patch(requireAdmin, asyncHandler(updateOrderStatus))
  .delete(requireAdmin, asyncHandler(deleteOrder));

export default router;
