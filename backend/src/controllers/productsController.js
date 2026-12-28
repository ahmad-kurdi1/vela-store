import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { httpError } from '../utils/http.js';
import { escapeRegex, hasOwn, isObjectIdHex, isPlainObject } from '../utils/validation.js';
import { deleteCloudinaryImageByUrl } from '../utils/cloudinaryCleanup.js';

const LANGUAGES = ['en', 'ar', 'fr'];
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CATEGORY_PATTERN = /^[a-z][a-z0-9-]*$/;
const SAFE_HTTP_IMAGE = /^https?:\/\/[^\s"'<>`]+$/i;
const SAFE_LOCAL_IMAGE = /^(?:\.\.?\/|\/)?[A-Za-z0-9_\-./]+\.(?:png|jpe?g|webp|gif|svg)$/i;
const MAX_PRICE = 1000000;
const MAX_STOCK = 1000000;
const MAX_SLUG_LENGTH = 64;
const MAX_CATEGORY_LENGTH = 32;
const MAX_IMAGE_LENGTH = 500;
const MAX_NAME_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 1200;
const MAX_SIZES = 20;
const MAX_SIZE_LENGTH = 16;
const MAX_SPECS = 24;
const MAX_SPEC_LENGTH = 120;
const MAX_SPEC_BYTES = 10000;
const MAX_SEARCH_LENGTH = 100;

function invalidProduct(message) {
  return httpError(400, 'INVALID_PRODUCT', message);
}

function parseSlug(value) {
  if (typeof value !== 'string') {
    throw invalidProduct('Product ID must be a string.');
  }
  const slug = value.trim().toLowerCase();
  if (!slug || slug.length > MAX_SLUG_LENGTH || !SLUG_PATTERN.test(slug)) {
    throw invalidProduct('Product ID must use lowercase letters, numbers, and single hyphens.');
  }
  return slug;
}

function parseCategory(value) {
  if (typeof value !== 'string') {
    throw invalidProduct('category is required and must be a string.');
  }
  const category = value.trim().toLowerCase();
  if (!category || category.length > MAX_CATEGORY_LENGTH || !CATEGORY_PATTERN.test(category)) {
    throw invalidProduct('category must be a lowercase identifier using letters, numbers, and hyphens.');
  }
  return category;
}

function parsePrice(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw invalidProduct('price must be a finite number.');
  }
  if (value < 0 || value > MAX_PRICE) {
    throw invalidProduct(`price must be between 0 and ${MAX_PRICE}.`);
  }
  return Math.round(value * 100) / 100;
}

function parseStock(value) {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw invalidProduct('stock must be an integer.');
  }
  if (value < 0 || value > MAX_STOCK) {
    throw invalidProduct(`stock must be between 0 and ${MAX_STOCK}.`);
  }
  return value;
}

function parseImage(value) {
  if (typeof value !== 'string') {
    throw invalidProduct('image must be a string.');
  }
  const image = value.trim();
  if (
    !image
    || image.length > MAX_IMAGE_LENGTH
    || (!SAFE_HTTP_IMAGE.test(image) && !SAFE_LOCAL_IMAGE.test(image))
  ) {
    throw invalidProduct('image must be an http(s) URL or a safe local image path.');
  }
  return image;
}

function parseLocalized(value, field, maxLength, existing) {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === 'string') {
    const text = value.trim();
    if (!text) {
      throw invalidProduct(`${field} cannot be empty.`);
    }
    if (text.length > maxLength) {
      throw invalidProduct(`${field} must be ${maxLength} characters or fewer.`);
    }
    return { en: text, ar: text, fr: text };
  }
  if (!isPlainObject(value)) {
    throw invalidProduct(`${field} must be a string or an object with en, ar, and fr translations.`);
  }
  const cleaned = {};
  for (const language of LANGUAGES) {
    const entry = value[language];
    if (entry === undefined || entry === null) {
      cleaned[language] = '';
      continue;
    }
    if (typeof entry !== 'string') {
      throw invalidProduct(`${field}.${language} must be a string.`);
    }
    const text = entry.trim();
    if (text.length > maxLength) {
      throw invalidProduct(`${field}.${language} must be ${maxLength} characters or fewer.`);
    }
    cleaned[language] = text;
  }
  const base = cleaned.en || cleaned.ar || cleaned.fr;
  const previous = isPlainObject(existing) ? existing : {};
  if (!base && !previous.en && !previous.ar && !previous.fr) {
    throw invalidProduct(`${field} must include at least one non-empty translation.`);
  }
  for (const language of LANGUAGES) {
    if (!cleaned[language]) {
      const fallback = typeof previous[language] === 'string' ? previous[language].trim() : '';
      cleaned[language] = fallback || base || previous.en || previous.ar || previous.fr;
    }
  }
  return cleaned;
}

function parseSizes(value) {
  if (!Array.isArray(value)) {
    throw invalidProduct('sizes must be an array of strings.');
  }
  const sizes = [];
  for (const entry of value) {
    if (typeof entry !== 'string') {
      throw invalidProduct('sizes must contain only strings.');
    }
    const size = entry.trim();
    if (!size || size.length > MAX_SIZE_LENGTH) {
      throw invalidProduct(`Each size must be between 1 and ${MAX_SIZE_LENGTH} characters.`);
    }
    if (!sizes.includes(size)) {
      sizes.push(size);
    }
  }
  if (sizes.length > MAX_SIZES) {
    throw invalidProduct(`sizes cannot contain more than ${MAX_SIZES} entries.`);
  }
  return sizes;
}

function isSafeSpecNode(value, depth) {
  if (value === null) {
    return true;
  }
  if (typeof value === 'string') {
    return value.length <= 500;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value);
  }
  if (typeof value === 'boolean') {
    return true;
  }
  if (depth >= 5) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.length <= 100 && value.every((entry) => isSafeSpecNode(entry, depth + 1));
  }
  if (isPlainObject(value)) {
    const entries = Object.entries(value);
    if (entries.length > 100) {
      return false;
    }
    return entries.every(([key, entry]) => (
      key.length > 0
      && key.length <= 100
      && !key.startsWith('$')
      && !key.includes('.')
      && !key.includes('\0')
      && isSafeSpecNode(entry, depth + 1)
    ));
  }
  return false;
}

function parseSpecs(value) {
  if (Array.isArray(value)) {
    if (value.length > MAX_SPECS) {
      throw invalidProduct(`specs cannot contain more than ${MAX_SPECS} entries.`);
    }
    const specs = [];
    for (const entry of value) {
      if (typeof entry !== 'string') {
        throw invalidProduct('specs must contain only strings when provided as an array.');
      }
      const spec = entry.trim();
      if (!spec || spec.length > MAX_SPEC_LENGTH) {
        throw invalidProduct(`Each spec must be between 1 and ${MAX_SPEC_LENGTH} characters.`);
      }
      if (!specs.includes(spec)) {
        specs.push(spec);
      }
    }
    return specs;
  }
  if (isPlainObject(value)) {
    if (!isSafeSpecNode(value, 0)) {
      throw invalidProduct('specs contains unsupported or unsafe values.');
    }
    if (JSON.stringify(value).length > MAX_SPEC_BYTES) {
      throw invalidProduct('specs payload is too large.');
    }
    return value;
  }
  throw invalidProduct('specs must be an array of strings or an object.');
}

function buildProductPayload(body, partial, existing) {
  if (!isPlainObject(body)) {
    throw invalidProduct('Request body must be a JSON object.');
  }
  const payload = {};
  const existingName = existing ? existing.name : null;
  const existingDescription = existing ? existing.description : null;

  if (hasOwn(body, 'slug') || hasOwn(body, 'id')) {
    payload.slug = parseSlug(hasOwn(body, 'slug') ? body.slug : body.id);
  } else if (!partial) {
    throw invalidProduct('Product ID is required.');
  }

  if (hasOwn(body, 'category') || hasOwn(body, 'categoryKey')) {
    payload.category = parseCategory(hasOwn(body, 'category') ? body.category : body.categoryKey);
  } else if (!partial) {
    throw invalidProduct('category is required.');
  }

  if (hasOwn(body, 'price')) {
    payload.price = parsePrice(body.price);
  } else if (!partial) {
    throw invalidProduct('price is required.');
  }

  if (hasOwn(body, 'image')) {
    payload.image = parseImage(body.image);
  } else if (!partial) {
    throw invalidProduct('image is required.');
  }

  if (hasOwn(body, 'name')) {
    const name = parseLocalized(body.name, 'name', MAX_NAME_LENGTH, existingName);
    if (!name) {
      throw invalidProduct('name cannot be null.');
    }
    payload.name = name;
  } else if (!partial) {
    throw invalidProduct('name is required.');
  }

  if (hasOwn(body, 'description')) {
    const description = parseLocalized(
      body.description,
      'description',
      MAX_DESCRIPTION_LENGTH,
      existingDescription
    );
    if (!description) {
      throw invalidProduct('description cannot be null.');
    }
    payload.description = description;
  } else if (!partial) {
    payload.description = { ...payload.name };
  }

  if (hasOwn(body, 'stock')) {
    payload.stock = parseStock(body.stock);
  } else if (!partial) {
    payload.stock = 0;
  }

  if (hasOwn(body, 'sizes')) {
    payload.sizes = parseSizes(body.sizes);
  } else if (!partial) {
    payload.sizes = [];
  }

  if (hasOwn(body, 'specs')) {
    payload.specs = parseSpecs(body.specs);
  } else if (!partial) {
    payload.specs = {};
  }

  return payload;
}

async function findProductOrThrow(identifier) {
  const value = typeof identifier === 'string' ? identifier.trim() : '';
  if (!value || value.length > 128) {
    throw invalidProduct('A valid product ID is required.');
  }
  const query = isObjectIdHex(value)
    ? { $or: [{ _id: value }, { slug: value.toLowerCase() }] }
    : { slug: value.toLowerCase() };
  const product = await Product.findOne(query);
  if (!product) {
    throw httpError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  }
  return product;
}

export async function listProducts(req, res) {
  const filter = {};
  if (req.query.category !== undefined) {
    filter.category = parseCategory(req.query.category);
  }
  if (req.query.search !== undefined) {
    if (typeof req.query.search !== 'string') {
      throw invalidProduct('search must be a single string.');
    }
    const term = req.query.search.trim();
    if (term.length > MAX_SEARCH_LENGTH) {
      throw invalidProduct(`search must be ${MAX_SEARCH_LENGTH} characters or fewer.`);
    }
    if (term) {
      const pattern = new RegExp(escapeRegex(term), 'i');
      filter.$or = [
        { slug: pattern },
        { 'name.en': pattern },
        { 'name.ar': pattern },
        { 'name.fr': pattern }
      ];
    }
  }
  const products = await Product.find(filter).sort({ createdAt: 1, _id: 1 });
  res.json(products);
}

export async function getProduct(req, res) {
  const product = await findProductOrThrow(req.params.id);
  res.json(product);
}

export async function createProduct(req, res) {
  const payload = buildProductPayload(req.body, false);
  const existing = await Product.exists({ slug: payload.slug });
  if (existing) {
    throw httpError(409, 'PRODUCT_EXISTS', 'A product with this ID already exists.');
  }
  const product = await Product.create(payload);
  res.status(201).json(product);
}

export async function updateProduct(req, res) {
  const product = await findProductOrThrow(req.params.id);
  const prevImage = product.image;

  const payload = buildProductPayload(req.body, true, product);
  if (payload.slug && payload.slug !== product.slug) {
    throw invalidProduct('Product ID cannot be changed.');
  }
  delete payload.slug;
  if (Object.keys(payload).length === 0) {
    throw invalidProduct('No valid product fields were provided.');
  }
  product.set(payload);
  await product.save();

  // Safe Cloudinary cleanup: remove old image if it changed
  if (prevImage && prevImage !== payload.image) {
    try {
      const { deleted, reason } = await deleteCloudinaryImageByUrl(prevImage);
      if (!deleted) {
        console.warn(`cloudinaryCleanup: old product image not deleted, reason=${reason}`, { prevImage });
      }
    } catch (error) {
      console.warn('cloudinaryCleanup: old product image delete failed', {
        prevImage,
        error: error.message
      });
    }
  }

  res.json(product);
}

export async function deleteProduct(req, res) {
  const product = await findProductOrThrow(req.params.id);
  const prevImage = product.image;

  const total = await Product.countDocuments();
  if (total <= 1) {
    throw httpError(409, 'LAST_PRODUCT', 'Keep at least one product in the catalog.');
  }
  const referenced = await Order.exists({
    $or: [{ 'items.productId': product._id }, { 'items.slug': product.slug }]
  });
  if (referenced) {
    throw httpError(409, 'PRODUCT_IN_USE', 'This product appears in existing orders and cannot be deleted.');
  }
  await product.deleteOne();

  // Safe Cloudinary cleanup: remove the deleted product's image
  if (prevImage) {
    try {
      const { deleted, reason } = await deleteCloudinaryImageByUrl(prevImage);
      if (!deleted) {
        console.warn(`cloudinaryCleanup: deleted product image not removed from Cloudinary, reason=${reason}`, { prevImage });
      }
    } catch (error) {
      console.warn('cloudinaryCleanup: deleted product image delete failed', {
        prevImage,
        error: error.message
      });
    }
  }

  res.json({ deleted: true, id: product.slug });
}
