import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    slug: { type: String, required: true },
    nameSnapshot: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    size: { type: String, default: '' }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    customerName: { type: String, default: 'Guest', trim: true },
    customerEmail: { type: String, default: '', trim: true },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    cityAddress: { type: String, required: true, trim: true, maxlength: 300 },
    notes: { type: String, default: '', trim: true, maxlength: 500 },
    paymentMethod: { type: String, enum: ['cod', 'COD'], default: 'cod', trim: true },
    currency: { type: String, default: 'USD', trim: true },
    subtotal: { type: Number, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['pending', 'confirmed', 'cancelled'], default: 'confirmed' },
    items: { type: [orderItemSchema], required: true }
  },
  { timestamps: true }
);

export const Order = mongoose.model('Order', orderSchema);
