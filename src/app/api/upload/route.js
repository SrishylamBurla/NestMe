import { NextResponse } from "next/server";
import {getAuthUser} from "@/lib/getAuthUser";
import {rateLimit,json} from "@/lib/apiProtection";
import {validUpload,uploadSignature} from "@/lib/productionRules";
import cloudinary from "@/lib/cloudinary";

export async function POST(req) {
  try {
    const user=await getAuthUser(req);if(!user)return json({message:"Unauthorized"},401);
    const denied=await rateLimit("support-upload",user._id,20);if(denied)return denied;
    if(Number(req.headers.get("content-length"))>6*1024*1024)return json({message:"Upload too large"},413);
    const formData = await req.formData();
    const file = formData.get("file");

    if (!validUpload(file)) {
      return NextResponse.json(
        { error: "Upload a JPG, PNG, WebP or PDF up to 5 MB" },
        { status: 400 }
      );
    }

    // ✅ Convert file → buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    if(!uploadSignature(buffer,file.type))return json({message:"Invalid file content"},400);

    // ✅ Upload to Cloudinary
    const uploadRes = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: "NestMe/support",
            resource_type: "auto",
          },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        )
        .end(buffer);
    });

    return NextResponse.json({
      url: uploadRes.secure_url,
    });

  } catch (error) {
    console.error("UPLOAD ERROR:", error);

    return NextResponse.json(
      { error: "Upload failed" },
      { status: 500 }
    );
  }
}