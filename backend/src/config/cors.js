const DEFAULT_ALLOWED_ORIGINS = ['http://localhost:5173'];

function normalizeOrigin(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null;
    }
    if (url.username || url.password || url.search || url.hash) {
      return null;
    }
    if (url.pathname !== '/') {
      return null;
    }
    return url.origin.toLowerCase();
  } catch {
    return null;
  }
}

export function getAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGINS;
  const entries = typeof raw === 'string' ? raw.split(',') : [];
  const origins = entries.map(normalizeOrigin).filter(Boolean);
  if (origins.length === 0) {
    return [...DEFAULT_ALLOWED_ORIGINS];
  }
  return [...new Set(origins)];
}

export function isOriginAllowed(origin, allowedOrigins = getAllowedOrigins()) {
  const normalized = normalizeOrigin(origin);
  return Boolean(normalized) && allowedOrigins.includes(normalized);
}
