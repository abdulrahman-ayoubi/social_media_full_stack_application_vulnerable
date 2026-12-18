const port = Number(process.env.PORT) || 5000;
const publicBase = (process.env.API_PUBLIC_URL || `http://127.0.0.1:${port}`).replace(/\/$/, "");
const publicOrigin = new URL(publicBase).origin;
const localImagePath = /^\/uploads\/[a-f0-9]{36}\.(?:jpg|png|gif|webp)$/i;

function isLocalImageUrl(value) {
  if (value === "") return true;
  if (typeof value !== "string" || value.length > 2048) return false;

  try {
    const parsed = new URL(value, publicBase);
    return (
      parsed.origin === publicOrigin &&
      localImagePath.test(parsed.pathname) &&
      !parsed.search &&
      !parsed.hash
    );
  } catch (_) {
    return false;
  }
}

// Old Cloudinary or other remote URLs are hidden rather than fetched, so an
// offline browser never tries to contact a third-party image host.
function normalizeLocalImageUrl(value) {
  if (typeof value !== "string" || !isLocalImageUrl(value)) return "";
  if (value.startsWith("/uploads/")) return `${publicBase}${value}`;
  return value;
}

module.exports = { isLocalImageUrl, normalizeLocalImageUrl };
