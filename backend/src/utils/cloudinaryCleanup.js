import { v2 as cloudinary } from 'cloudinary';

function isCloudinaryHostname(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname.includes('cloudinary.com');
  } catch {
    return false;
  }
}

function extractCloudinaryPublicId(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') {
    return null;
  }

  if (!isCloudinaryHostname(imageUrl)) {
    return null;
  }

  try {
    const parsed = new URL(imageUrl);
    const hostname = parsed.hostname.toLowerCase();

    // Expected pattern: res.cloudinary.com/<cloud_name>/image/upload/<public_id>[/...]
    // Or: res.cloudinary.com/<cloud_name>/upload/<public_id>[/...]
    // We need to find the public_id after /image/upload/ or /upload/

    let path = parsed.pathname || '';
    // Normalize: remove trailing slashes
    path = path.replace(/\/+$/, '');

    const uploadIndex = path.indexOf('/image/upload/');
    const uploadIdx2 = path.indexOf('/upload/');

    let segmentStart;
    if (uploadIndex !== -1) {
      segmentStart = uploadIndex + '/image/upload/'.length;
    } else if (uploadIdx2 !== -1) {
      segmentStart = uploadIdx2 + '/upload/'.length;
    } else {
      // Not a standard Cloudinary path
      return null;
    }

    // Extract the public_id portion (everything after /image/upload/ or /upload/)
    // up to the next slash or end
    const afterUpload = path.substring(segmentStart);
    const slashIndex = afterUpload.indexOf('/');
    const publicIdPart = slashIndex !== -1 ? afterUpload.substring(0, slashIndex) : afterUpload;

    // Strip optional version marker v123/
    const stripped = publicIdPart.replace(/^v\d+\//, '');

    // Strip file extension (last .and extension)
    // e.g., abc123.jpg -> abc123, abc123.webp -> abc123
    let publicId = stripped;
    const lastDot = stripped.lastIndexOf('.');
    if (lastDot > 0 && lastDot < stripped.length - 1) {
      publicId = stripped.substring(0, lastDot);
    }

    // Decode any URL-encoded characters
    // publicId = decodeURIComponent(publicId);

    if (!publicId) {
      return null;
    }

    return publicId;
  } catch (error) {
    console.warn('cloudinaryCleanup: failed to extract public_id', error);
    return null;
  }
}

function deleteCloudinaryImageByUrl(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') {
    return { deleted: false, reason: 'not-cloudinary-url' };
  }

  if (!isCloudinaryHostname(imageUrl)) {
    return { deleted: false, reason: 'not-cloudinary-url' };
  }

  const publicId = extractCloudinaryPublicId(imageUrl);
  if (!publicId) {
    return { deleted: false, reason: 'invalid-public-id' };
  }

  return new Promise((resolve) => {
    cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true }, (error, result) => {
      if (error) {
        console.warn('cloudinaryCleanup: uploader.destroy failed', { publicId, error });
        resolve({ deleted: false, reason: error.message || 'cloudinary_error' });
      } else {
        // cloudinary v2 returns: { result: 'deleted', id: 'public_id', deleted: true }
        const deleted = result && result.result === 'deleted';
        resolve({ deleted, result });
      }
    });
  });
}

export { extractCloudinaryPublicId, deleteCloudinaryImageByUrl };
