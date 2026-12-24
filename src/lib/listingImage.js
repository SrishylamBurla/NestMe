// Only plain, versioned Cloudinary uploads are eligible. Preserve signed,
// transformed, private and external URLs verbatim.
const upload =
  /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/v\d+\/[^?#]+\.(?:jpe?g|png|webp|avif)$/i;

export function responsiveUpload(src) {
  return typeof src === "string" && upload.test(src);
}

export function listingLoader({ src, width }) {
  if (!responsiveUpload(src) || !Number.isInteger(width) || width <= 0)
    return src;
  return src.replace(
    "/image/upload/",
    "/image/upload/c_limit,w_" + Math.min(width, 2048) + ",q_auto,f_auto/",
  );
}
