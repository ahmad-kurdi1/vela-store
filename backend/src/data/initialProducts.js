import { pathToFileURL } from 'url';

const SOURCE_FILE = 'C:\\Users\\ASUS\\Desktop\\testcode\\src\\data\\products.js';
const LANGUAGES = ['en', 'ar', 'fr'];
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CATEGORY_PATTERN = /^[a-z][a-z0-9-]*$/;
const FALLBACK_PRODUCTS = [
  {
    id: 'aurora-headphones',
    categoryKey: 'electronics',
    price: 129,
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
    badge: 'bestseller',
    rating: 4.8,
    stock: 18,
    specs: ['driver', 'battery', 'connectivity', 'weight']
  },
  {
    id: 'pulse-smart-watch',
    categoryKey: 'electronics',
    price: 189,
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80',
    badge: 'newArrival',
    rating: 4.7,
    stock: 3,
    specs: ['display', 'battery', 'gps', 'water']
  },
  {
    id: 'orbit-mini-speaker',
    categoryKey: 'electronics',
    price: 79,
    image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=800&q=80',
    badge: 'limited',
    rating: 4.6,
    stock: 9,
    specs: ['output', 'battery', 'water', 'weight']
  },
  {
    id: 'everyday-oversized-tee',
    categoryKey: 'apparel',
    price: 34,
    image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=80',
    badge: 'bestseller',
    rating: 4.7,
    stock: 24,
    specs: ['material', 'fit', 'care', 'weight'],
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL']
  },
  {
    id: 'classic-moto-jacket',
    categoryKey: 'apparel',
    price: 149,
    image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80',
    badge: 'limited',
    rating: 4.9,
    stock: 0,
    specs: ['material', 'lining', 'hardware', 'care'],
    sizes: ['S', 'M', 'L', 'XL', 'XXL']
  },
  {
    id: 'cloud-knit-poncho',
    categoryKey: 'apparel',
    price: 64,
    image: 'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=800&q=80',
    badge: 'newArrival',
    rating: 4.6,
    stock: 6,
    specs: ['material', 'fit', 'care', 'weight'],
    sizes: ['S/M', 'L/XL']
  },
  {
    id: 'minimalist-canvas-backpack',
    categoryKey: 'accessories',
    price: 74,
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
    badge: 'bestseller',
    rating: 4.8,
    stock: 12,
    specs: ['material', 'capacity', 'laptop', 'water']
  },
  {
    id: 'round-polarized-sunglasses',
    categoryKey: 'accessories',
    price: 49,
    image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=800&q=80',
    badge: 'newArrival',
    rating: 4.5,
    stock: 2,
    specs: ['frame', 'lens', 'protection', 'fit']
  }
];

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : '';
}

function humanizeSlug(slug) {
  const words = String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
  return words.length > 0 ? words.join(' ') : 'Product';
}

function normalizeLocalized(value, fallback, maxLength) {
  const source = isPlainObject(value) ? value : {};
  const result = {};
  LANGUAGES.forEach((language) => {
    const cleaned = cleanText(source[language], maxLength);
    if (cleaned) {
      result[language] = cleaned;
    }
  });
  const base = result.en
    || result.ar
    || result.fr
    || cleanText(value, maxLength)
    || fallback;
  LANGUAGES.forEach((language) => {
    if (!result[language]) {
      result[language] = base;
    }
  });
  return result;
}

function normalizeList(value, maxEntries, maxLength) {
  if (!Array.isArray(value)) {
    return [];
  }
  const result = [];
  value.forEach((entry) => {
    if (typeof entry !== 'string' || result.length >= maxEntries) {
      return;
    }
    const cleaned = cleanText(entry, maxLength);
    if (cleaned && !result.includes(cleaned)) {
      result.push(cleaned);
    }
  });
  return result;
}

function normalizeSpecs(value) {
  if (Array.isArray(value)) {
    return normalizeList(value, 24, 120);
  }
  if (isPlainObject(value)) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return {};
    }
  }
  return {};
}

function normalizeProduct(raw) {
  if (!isPlainObject(raw)) {
    return null;
  }
  const slug = cleanText(raw.slug ?? raw.id, 64).toLowerCase();
  if (!slug || !SLUG_PATTERN.test(slug)) {
    return null;
  }
  const categorySource = cleanText(raw.category ?? raw.categoryKey, 32).toLowerCase();
  const category = CATEGORY_PATTERN.test(categorySource) ? categorySource : 'general';
  const priceValue = Number(raw.price);
  const price = Number.isFinite(priceValue) && priceValue >= 0
    ? Math.min(1000000, Math.round(priceValue * 100) / 100)
    : 0;
  const stockValue = raw.stock === undefined ? 0 : Number(raw.stock);
  const stock = Number.isInteger(stockValue) && stockValue >= 0
    ? Math.min(1000000, stockValue)
    : 0;
  const image = cleanText(raw.image, 500) || '/images/placeholder.png';
  const displayName = humanizeSlug(slug);
  const name = normalizeLocalized(raw.name ?? raw.names, displayName, 120);
  const description = normalizeLocalized(raw.description ?? raw.descriptions, name.en, 1200);
  const product = {
    id: slug,
    slug,
    categoryKey: categorySource || category,
    category,
    price,
    image,
    stock,
    sizes: normalizeList(raw.sizes, 20, 16),
    specs: normalizeSpecs(raw.specs),
    name,
    description,
    names: { ...name },
    descriptions: { ...description }
  };
  const badge = cleanText(raw.badge, 32);
  if (badge) {
    product.badge = badge;
  }
  if (raw.rating !== undefined && raw.rating !== null && raw.rating !== '') {
    const ratingValue = Number(raw.rating);
    if (Number.isFinite(ratingValue) && ratingValue >= 0 && ratingValue <= 5) {
      product.rating = Math.round(ratingValue * 10) / 10;
    }
  }
  return product;
}

function normalizeProductList(list) {
  if (!Array.isArray(list)) {
    return [];
  }
  const seen = new Set();
  const result = [];
  list.forEach((entry) => {
    const product = normalizeProduct(entry);
    if (product && !seen.has(product.slug)) {
      seen.add(product.slug);
      result.push(product);
    }
  });
  return result;
}

async function loadSourceProducts() {
  try {
    const sourceUrl = pathToFileURL(SOURCE_FILE).href;
    const module = await import(sourceUrl);
    const candidates = module.defaultProducts || module.products || module.default;
    return Array.isArray(candidates) ? candidates : [];
  } catch {
    return [];
  }
}

const loadedProducts = normalizeProductList(await loadSourceProducts());
const fallbackProducts = normalizeProductList(FALLBACK_PRODUCTS);

export const initialProducts = loadedProducts.length > 0 ? loadedProducts : fallbackProducts;
