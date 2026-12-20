import cloudinary from "@/lib/cloudinary";
import { protectedRoute, json, rateLimit, readMultipart } from "@/lib/apiProtection";
import { SUPPORT_MIME_TYPES, validatedFileBuffer } from "@/lib/uploadSecurity";

export const POST = protectedRoute(async (req, _ctx, user) => {
  const denied = await rateLimit("support-upload", user._id, 15);
  if (denied) return denied;
  const file = (await readMultipart(req, 6 * 1024 * 1024)).get("file");
  const buffer = await validatedFileBuffer(file, SUPPORT_MIME_TYPES);
  const result = await new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream({
      folder: "NestMe/support",
      resource_type: file.type === "application/pdf" ? "raw" : "image",
    }, (error, uploaded) => error ? reject(error) : resolve(uploaded)).end(buffer);
  });
  return json({ url: result.secure_url });
});
