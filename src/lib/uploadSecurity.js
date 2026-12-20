import { ApiError } from "./requestSecurity.js";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const IMAGE_MIME_TYPES = Object.freeze(["image/jpeg", "image/png", "image/webp"]);
export const SUPPORT_MIME_TYPES = Object.freeze([...IMAGE_MIME_TYPES, "application/pdf"]);
const hexPrefix = (bytes, prefix) => bytes.subarray(0, prefix.length / 2).toString("hex") === prefix;

// This is an additional signature check, not malware scanning or a substitute
// for a trusted image decoder. Cloudinary processes image uploads separately.
export function matchesFileSignature(bytes, type) {
  if (!Buffer.isBuffer(bytes)) return false;
  switch (type) {
    case "image/jpeg": return bytes.length >= 4 && hexPrefix(bytes, "ffd8ff");
    case "image/png": return bytes.length >= 8 && hexPrefix(bytes, "89504e470d0a1a0a");
    case "image/webp": return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
    case "application/pdf": return bytes.length >= 5 && bytes.toString("ascii", 0, 5) === "%PDF-";
    default: return false;
  }
}

export async function validatedFileBuffer(file, allowed = IMAGE_MIME_TYPES) {
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function" ||
      !allowed.includes(file.type) || !Number.isSafeInteger(file.size) ||
      file.size < 1 || file.size > MAX_FILE_BYTES) {
    throw new ApiError("Invalid file type or size (maximum 5 MB per file).", 400);
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length !== file.size || buffer.length > MAX_FILE_BYTES || !matchesFileSignature(buffer, file.type)) {
    throw new ApiError("File content does not match the selected file type.", 400);
  }
  return buffer;
}
