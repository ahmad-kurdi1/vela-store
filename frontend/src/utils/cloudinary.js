export function optimizeCloudinaryUrl(url, { width = 800 } = {}) {
  if (!url || typeof url !== 'string' || !url.includes('/image/upload/')) {
    return url;
  }

  const after = url.split('/image/upload/')[1];
  if (!after) {
    return url;
  }

  // If already has transformation flags, return unchanged
  // Check for existing flags: f_auto, q_auto, w_<num>, c_
  const flagsPattern = /^(f_auto|q_auto|w_\d+|c_[a-z0-9]+)(\/|$)/i;
  const parts = after.split('/');

  // Check if first segment is already a recognized flag
  if (flagsPattern.test(parts[0])) {
    return url;
  }

  // Reconstruct: /image/upload/f_auto,q_auto,c_limit,w_800/<rest>
  const rest = parts.slice(1).join('/');
  return `/image/upload/f_auto,q_auto,c_limit,w_${width}/${rest}`;
}
