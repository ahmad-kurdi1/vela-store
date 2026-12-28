import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { httpError } from '../utils/http.js';
import { logError } from '../utils/logger.js';
import { hasOwn, isObjectIdHex, isPlainObject } from '../utils/validation.js';

const ORDER_STATUSES = ['pending', 'confirmed', 'cancelled'];
const SUPPORTED_CURRENCIES = ['USD', 'EUR'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_ORDER_ITEMS = 50;
const MAX_ITEM_QUANTITY = 1000000;
const MAX_CUSTOMER_NAME_LENGTH = 120;
const MAX_EMAIL_LENGTH = 254;
const MAX_PHONE_LENGTH = 30;
const MIN_PHONE_DIGITS = 5;
const MAX_CITY_ADDRESS_LENGTH = 300;
const MAX_NOTES_LENGTH = 500;
const MAX_SIZE_LENGTH = 32;
const MAX_IDENTIFIER_LENGTH = 128;
const PHONE_PATTERN = /^\+?[0-9\s().-]+$/;
const PAYMENT_METHODS = ['cod', 'COD'];

function invalidOrder(message) {
  return httpError(400, 'INVALID_ORDER', message);
}

function parseMoneyAssertion(value, field) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw invalidOrder(`${field} must be a finite number.`);
  }
  if (value < 0) {
    throw invalidOrder(`${field} cannot be negative.`);
  }
  const cents = Math.round(value * 100);
  if (!Number.isSafeInteger(cents)) {
    throw invalidOrder(`${field} is too large.`);
  }
  return cents;
}

function parseOptionalMoney(value, field) {
  if (value === undefined || value === null) {
    return null;
  }
  return parseMoneyAssertion(value, field);
}

function parseCustomerName(value) {
  if (value === undefined || value === null) {
    return 'Guest';
  }
  if (typeof value !== 'string') {
    throw invalidOrder('customerName must be a string.');
  }
  const name = value.trim();
  if (name.length > MAX_CUSTOMER_NAME_LENGTH) {
    throw invalidOrder(`customerName must be ${MAX_CUSTOMER_NAME_LENGTH} characters or fewer.`);
  }
  return name || 'Guest';
}

function parseCustomerEmail(value) {
  if (value === undefined || value === null) {
    return '';
  }
  if (typeof value !== 'string') {
    throw invalidOrder('customerEmail must be a string.');
  }
  const email = value.trim().toLowerCase();
  if (!email) {
    return '';
  }
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    throw invalidOrder('customerEmail must be a valid email address.');
  }
  return email;
}

function parsePhone(value) {
  if (typeof value !== 'string') {
    throw invalidOrder('phone is required and must be a string.');
  }
  const phone = value.trim();
  if (!phone) {
    throw invalidOrder('phone is required.');
  }
  if (phone.length > MAX_PHONE_LENGTH) {
    throw invalidOrder(`phone must be ${MAX_PHONE_LENGTH} characters or fewer.`);
  }
  const digits = phone.replace(/\D/g, '');
  if (!PHONE_PATTERN.test(phone) || digits.length < MIN_PHONE_DIGITS) {
    throw invalidOrder('phone must be a valid phone number.');
  }
  return phone;
}

function parseCityAddress(value) {
  if (typeof value !== 'string') {
    throw invalidOrder('cityAddress is required and must be a string.');
  }
  const cityAddress = value.trim();
  if (!cityAddress) {
    throw invalidOrder('cityAddress is required.');
  }
  if (cityAddress.length > MAX_CITY_ADDRESS_LENGTH) {
    throw invalidOrder(`cityAddress must be ${MAX_CITY_ADDRESS_LENGTH} characters or fewer.`);
  }
  return cityAddress;
}

function parseNotes(value) {
  if (value === undefined || value === null) {
    return '';
  }
  if (typeof value !== 'string') {
    throw invalidOrder('notes must be a string.');
  }
  const notes = value.trim();
  if (notes.length > MAX_NOTES_LENGTH) {
    throw invalidOrder(`notes must be ${MAX_NOTES_LENGTH} characters or fewer.`);
  }
  return notes;
}

function parsePaymentMethod(value) {
  if (value === undefined || value === null) {
    return 'cod';
  }
  if (typeof value !== 'string') {
    throw invalidOrder('paymentMethod must be cod or COD.');
  }
  const paymentMethod = value.trim();
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    throw invalidOrder('paymentMethod must be cod or COD.');
  }
  return paymentMethod.toLowerCase();
}

function serializeOrder(order) {
  const plain = typeof order.toObject === 'function' ? order.toObject() : { ...order };
  return {
    ...plain,
    phone: typeof plain.phone === 'string' ? plain.phone : '',
    cityAddress: typeof plain.cityAddress === 'string' ? plain.cityAddress : '',
    notes: typeof plain.notes === 'string' ? plain.notes : '',
    paymentMethod: typeof plain.paymentMethod === 'string' && plain.paymentMethod
      ? plain.paymentMethod
      : 'cod'
  };
}

function parseCurrency(value) {
  if (value === undefined || value === null) {
    return 'USD';
  }
  if (typeof value !== 'string') {
    throw invalidOrder('currency must be USD or EUR.');
  }
  const currency = value.trim().toUpperCase();
  if (!SUPPORTED_CURRENCIES.includes(currency)) {
    throw invalidOrder('currency must be USD or EUR.');
  }
  return currency;
}

function parseRawItems(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw invalidOrder('Order must include at least one item.');
  }
  if (value.length > MAX_ORDER_ITEMS) {
    throw invalidOrder(`Order cannot include more than ${MAX_ORDER_ITEMS} items.`);
  }
  return value.map((entry, index) => {
    if (!isPlainObject(entry)) {
      throw invalidOrder(`items[${index}] must be an object.`);
    }
    const candidates = [];
    for (const key of ['productId', 'slug', 'id']) {
      if (hasOwn(entry, key) && entry[key] !== undefined && entry[key] !== null) {
        if (typeof entry[key] !== 'string') {
          throw invalidOrder(`items[${index}].${key} must be a string.`);
        }
        const candidate = entry[key].trim();
        if (!candidate || candidate.length > MAX_IDENTIFIER_LENGTH) {
          throw invalidOrder(`items[${index}].${key} must be between 1 and ${MAX_IDENTIFIER_LENGTH} characters.`);
        }
        candidates.push({ key, value: candidate });
      }
    }
    if (candidates.length === 0) {
      throw invalidOrder(`items[${index}].productId is required.`);
    }
    const quantity = entry.quantity;
    if (
      typeof quantity !== 'number'
      || !Number.isInteger(quantity)
      || quantity < 1
      || quantity > MAX_ITEM_QUANTITY
    ) {
      throw invalidOrder(`items[${index}].quantity must be an integer between 1 and ${MAX_ITEM_QUANTITY}.`);
    }
    let size = '';
    if (entry.size !== undefined && entry.size !== null) {
      if (typeof entry.size !== 'string') {
        throw invalidOrder(`items[${index}].size must be a string.`);
      }
      size = entry.size.trim();
      if (size.length > MAX_SIZE_LENGTH) {
        throw invalidOrder(`items[${index}].size must be ${MAX_SIZE_LENGTH} characters or fewer.`);
      }
    }
    const priceAssertions = [];
    for (const key of ['unitPrice', 'price']) {
      if (hasOwn(entry, key) && entry[key] !== undefined && entry[key] !== null) {
        const field = `items[${index}].${key}`;
        priceAssertions.push({ field, cents: parseMoneyAssertion(entry[key], field) });
      }
    }
    const lineTotalAssertions = [];
    for (const key of ['lineTotal', 'itemTotal', 'total']) {
      if (hasOwn(entry, key) && entry[key] !== undefined && entry[key] !== null) {
        const field = `items[${index}].${key}`;
        lineTotalAssertions.push({ field, cents: parseMoneyAssertion(entry[key], field) });
      }
    }
    return { index, candidates, quantity, size, priceAssertions, lineTotalAssertions };
  });
}

async function resolveOrderLines(rawItems) {
  const values = new Set();
  rawItems.forEach((item) => {
    item.candidates.forEach((candidate) => values.add(candidate.value));
  });
  const queries = [];
  for (const value of values) {
    const lower = value.toLowerCase();
    if (isObjectIdHex(value)) {
      queries.push({ _id: value }, { slug: lower });
    } else {
      queries.push({ slug: lower });
    }
  }
  const products = queries.length > 0 ? await Product.find({ $or: queries }) : [];
  const byId = new Map();
  const bySlug = new Map();
  products.forEach((product) => {
    byId.set(product._id.toString(), product);
    bySlug.set(product.slug, product);
  });

  const resolveProduct = (value) => {
    const lower = value.toLowerCase();
    return (isObjectIdHex(value) ? byId.get(lower) : null) || bySlug.get(lower) || null;
  };

  const lineMap = new Map();
  for (const item of rawItems) {
    let product = null;
    for (const candidate of item.candidates) {
      const found = resolveProduct(candidate.value);
      if (!found) {
        throw httpError(404, 'PRODUCT_NOT_FOUND', `Product not found: ${candidate.value}`, {
          productId: candidate.value
        });
      }
      if (product && !product._id.equals(found._id)) {
        throw invalidOrder(`items[${item.index}] references conflicting products.`);
      }
      product = found;
    }
    const availableSizes = Array.isArray(product.sizes) ? product.sizes : [];
    if (item.size && !availableSizes.includes(item.size)) {
      throw invalidOrder(`items[${item.index}].size is not available for product ${product.slug}.`);
    }
    const unitPriceCents = Math.round(Number(product.price) * 100);
    if (!Number.isSafeInteger(unitPriceCents) || unitPriceCents < 0) {
      throw httpError(409, 'INVALID_PRODUCT_PRICE', `Product ${product.slug} has an invalid price.`, {
        productId: product._id.toString(),
        slug: product.slug
      });
    }
    for (const assertion of item.priceAssertions) {
      if (assertion.cents !== unitPriceCents) {
        throw httpError(400, 'ORDER_PRICE_MISMATCH', `${assertion.field} does not match the server price.`, {
          index: item.index,
          field: assertion.field,
          productId: product._id.toString(),
          slug: product.slug,
          expected: unitPriceCents / 100,
          received: assertion.cents / 100
        });
      }
    }
    const expectedLineTotalCents = unitPriceCents * item.quantity;
    if (!Number.isSafeInteger(expectedLineTotalCents)) {
      throw invalidOrder(`items[${item.index}] total is too large.`);
    }
    for (const assertion of item.lineTotalAssertions) {
      if (assertion.cents !== expectedLineTotalCents) {
        throw httpError(
          400,
          'ORDER_LINE_TOTAL_MISMATCH',
          `${assertion.field} does not match the server-calculated line total.`,
          {
            index: item.index,
            field: assertion.field,
            productId: product._id.toString(),
            slug: product.slug,
            expected: expectedLineTotalCents / 100,
            received: assertion.cents / 100
          }
        );
      }
    }
    const key = `${product._id.toString()}::${item.size}`;
    const existing = lineMap.get(key);
    if (existing) {
      existing.quantity += item.quantity;
      if (existing.quantity > MAX_ITEM_QUANTITY) {
        throw invalidOrder(`Total quantity for product ${product.slug} is too large.`);
      }
    } else {
      lineMap.set(key, { product, size: item.size, quantity: item.quantity });
    }
  }

  const lines = [...lineMap.values()];
  let subtotalCents = 0;
  const items = lines.map((line) => {
    const unitPriceCents = Math.round(Number(line.product.price) * 100);
    if (!Number.isSafeInteger(unitPriceCents) || unitPriceCents < 0) {
      throw httpError(409, 'INVALID_PRODUCT_PRICE', `Product ${line.product.slug} has an invalid price.`, {
        productId: line.product._id.toString(),
        slug: line.product.slug
      });
    }
    const lineTotalCents = unitPriceCents * line.quantity;
    if (!Number.isSafeInteger(lineTotalCents)) {
      throw invalidOrder(`Total for product ${line.product.slug} is too large.`);
    }
    subtotalCents += lineTotalCents;
    if (!Number.isSafeInteger(subtotalCents)) {
      throw invalidOrder('Order total is too large.');
    }
    const name = line.product.name || {};
    return {
      productId: line.product._id,
      slug: line.product.slug,
      nameSnapshot: name.en || name.ar || name.fr || line.product.slug,
      unitPrice: unitPriceCents / 100,
      quantity: line.quantity,
      size: line.size
    };
  });

  const stockMap = new Map();
  for (const line of lines) {
    const key = line.product._id.toString();
    const existing = stockMap.get(key);
    if (existing) {
      existing.quantity += line.quantity;
      if (existing.quantity > MAX_ITEM_QUANTITY) {
        throw invalidOrder(`Total quantity for product ${line.product.slug} is too large.`);
      }
    } else {
      stockMap.set(key, { product: line.product, quantity: line.quantity });
    }
  }
  const stockEntries = [...stockMap.values()].sort((left, right) => (
    left.product._id.toString().localeCompare(right.product._id.toString())
  ));
  return { lines, stockEntries, items, subtotalCents, totalCents: subtotalCents };
}

function stockError(product, requested, available) {
  return httpError(409, 'INSUFFICIENT_STOCK', `Insufficient stock for ${product.slug}.`, {
    productId: product._id.toString(),
    slug: product.slug,
    requested,
    available
  });
}

async function rollbackStock(entries) {
  for (const entry of [...entries].reverse()) {
    try {
      const result = await Product.updateOne(
        { _id: entry.product._id },
        { $inc: { stock: entry.quantity } }
      );
      if (result.matchedCount === 0) {
        logError('stock_rollback_skipped', {
          productId: entry.product._id.toString(),
          slug: entry.product.slug
        });
      }
    } catch (error) {
      logError('stock_rollback_failed', {
        productId: entry.product._id.toString(),
        slug: entry.product.slug,
        message: error && error.message
      });
    }
  }
}

async function rollbackRestorations(items) {
  for (const item of [...items].reverse()) {
    try {
      const result = await Product.updateOne(
        { _id: item.productId, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }
      );
      if (result.matchedCount === 0) {
        logError('stock_restore_rollback_skipped', {
          productId: item.productId ? item.productId.toString() : '',
          slug: item.slug
        });
      }
    } catch (error) {
      logError('stock_restore_rollback_failed', {
        productId: item.productId ? item.productId.toString() : '',
        slug: item.slug,
        message: error && error.message
      });
    }
  }
}

async function findOrderOrThrow(identifier) {
  if (!isObjectIdHex(identifier)) {
    throw httpError(400, 'INVALID_ORDER_ID', 'A valid order ID is required.');
  }
  const order = await Order.findById(identifier);
  if (!order) {
    throw httpError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }
  return order;
}

async function cancelOrder(order) {
  const previousStatus = order.status;
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: previousStatus },
    { $set: { status: 'cancelled' } },
    { new: true, runValidators: true }
  );
  if (!updated) {
    throw httpError(409, 'ORDER_CONFLICT', 'Order status changed concurrently. Please retry.');
  }
  const restored = [];
  try {
    for (const item of updated.items) {
      const result = await Product.updateOne(
        { _id: item.productId },
        { $inc: { stock: item.quantity } }
      );
      if (result.matchedCount === 0) {
        throw httpError(409, 'STOCK_RESTORE_FAILED', `Cannot restore stock for missing product ${item.slug}.`, {
          orderId: order._id.toString(),
          productId: item.productId ? item.productId.toString() : '',
          slug: item.slug
        });
      }
      restored.push(item);
    }
  } catch (error) {
    await rollbackRestorations(restored);
    try {
      await Order.updateOne(
        { _id: order._id, status: 'cancelled' },
        { $set: { status: previousStatus } }
      );
    } catch (revertError) {
      logError('order_status_revert_failed', {
        orderId: order._id.toString(),
        message: revertError && revertError.message
      });
    }
    if (error && error.status) {
      throw error;
    }
    throw httpError(500, 'STOCK_RESTORE_FAILED', 'Failed to restore stock for cancelled order.', {
      orderId: order._id.toString()
    });
  }
  return updated;
}

export async function listOrders(req, res) {
  const filter = {};
  if (req.query.status !== undefined) {
    if (typeof req.query.status !== 'string' || !ORDER_STATUSES.includes(req.query.status)) {
      throw invalidOrder(`status must be one of: ${ORDER_STATUSES.join(', ')}.`);
    }
    filter.status = req.query.status;
  }
  const orders = await Order.find(filter).sort({ createdAt: -1, _id: -1 });
  res.json(orders.map(serializeOrder));
}

export async function getOrder(req, res) {
  const order = await findOrderOrThrow(req.params.id);
  res.json(serializeOrder(order));
}

export async function createOrder(req, res) {
  if (!isPlainObject(req.body)) {
    throw invalidOrder('Order payload must be a JSON object.');
  }
  const customerName = parseCustomerName(req.body.customerName);
  const customerEmail = parseCustomerEmail(req.body.customerEmail);
  const phone = parsePhone(req.body.phone);
  const cityAddress = parseCityAddress(req.body.cityAddress);
  const notes = parseNotes(req.body.notes);
  const paymentMethod = parsePaymentMethod(req.body.paymentMethod);
  const currency = parseCurrency(req.body.currency);
  const clientSubtotalCents = parseOptionalMoney(req.body.subtotal, 'subtotal');
  const clientTotalCents = parseOptionalMoney(req.body.total, 'total');
  const rawItems = parseRawItems(req.body.items);
  const { stockEntries, items, subtotalCents, totalCents } = await resolveOrderLines(rawItems);

  if (clientSubtotalCents !== null && clientSubtotalCents !== subtotalCents) {
    throw httpError(400, 'ORDER_SUBTOTAL_MISMATCH', 'Order subtotal does not match the server-calculated subtotal.', {
      expected: subtotalCents / 100,
      received: clientSubtotalCents / 100
    });
  }
  if (clientTotalCents !== null && clientTotalCents !== totalCents) {
    throw httpError(400, 'ORDER_TOTAL_MISMATCH', 'Order total does not match the server-calculated total.', {
      expected: totalCents / 100,
      received: clientTotalCents / 100
    });
  }

  for (const entry of stockEntries) {
    if (entry.product.stock < entry.quantity) {
      throw stockError(entry.product, entry.quantity, entry.product.stock);
    }
  }

  const decremented = [];
  try {
    for (const entry of stockEntries) {
      const updated = await Product.findOneAndUpdate(
        { _id: entry.product._id, stock: { $gte: entry.quantity } },
        { $inc: { stock: -entry.quantity } },
        { new: true }
      );
      if (!updated) {
        const current = await Product.findById(entry.product._id).select('stock').lean();
        if (!current) {
          throw httpError(404, 'PRODUCT_NOT_FOUND', `Product not found: ${entry.product.slug}`, {
            productId: entry.product._id.toString(),
            slug: entry.product.slug
          });
        }
        throw stockError(entry.product, entry.quantity, current.stock);
      }
      decremented.push(entry);
    }

    const order = await Order.create({
      customerName,
      customerEmail,
      phone,
      cityAddress,
      notes,
      paymentMethod,
      currency,
      subtotal: subtotalCents / 100,
      total: totalCents / 100,
      status: 'confirmed',
      items
    });

    res.status(201).json(serializeOrder(order));
  } catch (error) {
    await rollbackStock(decremented);
    throw error;
  }
}

export async function updateOrderStatus(req, res) {
  if (!isPlainObject(req.body)) {
    throw invalidOrder('Request body must be a JSON object.');
  }
  const status = req.body.status;
  if (typeof status !== 'string' || !ORDER_STATUSES.includes(status)) {
    throw invalidOrder(`status must be one of: ${ORDER_STATUSES.join(', ')}.`);
  }
  const order = await findOrderOrThrow(req.params.id);
  if (order.status === status) {
    res.json(serializeOrder(order));
    return;
  }
  if (order.status === 'cancelled') {
    throw httpError(409, 'ORDER_CONFLICT', 'Cancelled orders cannot change status.');
  }
  if (status === 'cancelled') {
    const cancelled = await cancelOrder(order);
    res.json(serializeOrder(cancelled));
    return;
  }
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    { $set: { status } },
    { new: true, runValidators: true }
  );
  if (!updated) {
    throw httpError(409, 'ORDER_CONFLICT', 'Order status changed concurrently. Please retry.');
  }
  res.json(serializeOrder(updated));
}

export async function deleteOrder(req, res) {
  const order = await findOrderOrThrow(req.params.id);
  const target = order.status === 'cancelled' ? order : await cancelOrder(order);
  await Order.deleteOne({ _id: target._id });
  res.json({ deleted: true, id: target._id.toString(), order: serializeOrder(target) });
}
