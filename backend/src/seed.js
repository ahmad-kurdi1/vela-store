import './config/env.js';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { Product } from './models/Product.js';
import { initialProducts } from './data/initialProducts.js';

function localizedText(value, fallback, maxLength) {
  const clean = (entry) => {
    if (typeof entry !== 'string') {
      return '';
    }
    const trimmed = entry.trim();
    return trimmed ? trimmed.slice(0, maxLength) : '';
  };
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const en = clean(value.en) || fallback;
    const ar = clean(value.ar) || en;
    const fr = clean(value.fr) || en;
    return { en, ar, fr };
  }
  const text = clean(value) || fallback;
  return { en: text, ar: text, fr: text };
}

function normalizeStock(value) {
  const stock = Number(value ?? 0);
  return Number.isInteger(stock) && stock >= 0 ? stock : 0;
}

function normalizeSizes(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  const sizes = [];
  value.forEach((entry) => {
    if (typeof entry !== 'string' || sizes.length >= 20) {
      return;
    }
    const size = entry.trim().slice(0, 16);
    if (size && !sizes.includes(size)) {
      sizes.push(size);
    }
  });
  return sizes;
}

async function runSeed() {
  await connectDB(process.env.MONGODB_URI);

  for (const item of initialProducts) {
    const slug = String(item.slug || item.id || '').trim().toLowerCase();
    if (!slug) {
      continue;
    }
    const name = localizedText(item.name ?? item.names, slug, 120);
    const description = localizedText(item.description ?? item.descriptions, name.en, 1200);
    const category = String(item.category || item.categoryKey || 'general').trim().toLowerCase() || 'general';
    const priceValue = Number(item.price);
    const price = Number.isFinite(priceValue) && priceValue >= 0
      ? Math.round(priceValue * 100) / 100
      : 0;
    const image = typeof item.image === 'string' && item.image.trim()
      ? item.image.trim()
      : '/images/placeholder.png';

    await Product.updateOne(
      { slug },
      {
        $set: {
          slug,
          category,
          price,
          stock: normalizeStock(item.stock),
          image,
          sizes: normalizeSizes(item.sizes),
          name,
          description,
          specs: item.specs ?? {}
        }
      },
      { upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
  }

  console.log(`Seed completed (${initialProducts.length} items checked)`);
}

runSeed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await mongoose.disconnect();
    } catch {
      process.exitCode = 1;
    }
  });
