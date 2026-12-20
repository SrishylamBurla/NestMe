// Pure request guards shared by HTTP handlers and tests.
export class ApiError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
const tokenPattern = /^Bearer[ \t]+([^\s]+)$/i;

export function readBearer(headers) {
  const authorization = headers?.get("authorization");
  if (authorization == null) return { supplied: false, token: null };
  const match = tokenPattern.exec(authorization);
  return { supplied: true, token: match && match[1].length <= 8192 ? match[1] : null };
}

function httpOrigin(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.origin : null;
  } catch { return null; }
}

// Cookie-authenticated writes and pre-login JSON requests must not originate
// from unrelated websites. Explicit native bearer sessions are independent of
// cookies. Headerless native clients remain compatible.
export function isTrustedWrite(req, configuredOrigin = process.env.NEXT_PUBLIC_APP_URL, { allowBearer = true } = {}) {
  if (!req || safeMethods.has(req.method)) return true;
  const bearer = readBearer(req.headers);
  if (allowBearer && bearer.token) return true;
  const allowed = new Set([httpOrigin(req.url), httpOrigin(configuredOrigin)].filter(Boolean));
  const origin = req.headers.get("origin");
  if (origin !== null) return allowed.has(origin);
  const referer = req.headers.get("referer");
  if (referer !== null) return allowed.has(httpOrigin(referer));
  const fetchSite = req.headers.get("sec-fetch-site");
  return fetchSite === null || fetchSite === "same-origin";
}

export function requireTrustedWrite(req, options) {
  if (!isTrustedWrite(req, undefined, options)) throw new ApiError("Untrusted request origin", 403);
}

// Enforce actual streamed bytes, even for chunked requests without a length.
export async function readBoundedBody(req, max) {
  const length = req.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > max)) throw new ApiError("Request too large", 413);
  const chunks = [];
  let size = 0;
  if (req.body) {
    const reader = req.body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > max) {
          try { await reader.cancel(); } catch { /* reject even if cancellation fails */ }
          throw new ApiError("Request too large", 413);
        }
        chunks.push(Buffer.from(value));
      }
    } finally { reader.releaseLock(); }
  }
  return Buffer.concat(chunks, size);
}

export async function readMultipart(req, max) {
  requireTrustedWrite(req);
  const type = req.headers.get("content-type") || "";
  if (!/^multipart\/form-data\s*;/i.test(type)) throw new ApiError("Expected multipart form data", 415);
  const bytes = await readBoundedBody(req, max);
  try {
    return await new Response(bytes, { headers: { "Content-Type": type } }).formData();
  } catch { throw new ApiError("Invalid multipart form data", 400); }
}

export async function readJsonBody(req, max = 16384) {
  requireTrustedWrite(req);
  const bytes = await readBoundedBody(req, max);
  let data;
  try { data = JSON.parse(bytes.toString("utf8")); }
  catch { throw new ApiError("Invalid JSON"); }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new ApiError("Expected a JSON object");
  return data;
}
