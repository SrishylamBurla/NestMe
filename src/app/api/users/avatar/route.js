import { ApiError, rateLimit, readMultipart } from "@/lib/apiProtection";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { getAuthUser } from "@/lib/getAuthUser";
import cloudinary from "@/lib/cloudinary";
import streamifier from "streamifier";
import { validatedFileBuffer } from "@/lib/uploadSecurity";

export async function PUT(req) {
  try {
    await connectDB();

    const user = await getAuthUser(req);

    if (!user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const denied=await rateLimit("avatar",user._id,8);if(denied)return denied;
    const formData = await readMultipart(req, 6 * 1024 * 1024);
    const buffer = await validatedFileBuffer(formData.get("avatar"));

    const upload = () =>
      new Promise((resolve, reject) => {
        const stream =
          cloudinary.uploader.upload_stream(
            {
              folder: "NestMe/avatars",
              transformation: [
                {
                  width: 500,
                  height: 500,
                  crop: "fill",
                  gravity: "face",
                },
                {
                  quality: "auto",
                },
              ],
            },
            (error, result) => {
              if (error) reject(error);
              else resolve(result);
            }
          );

        streamifier
          .createReadStream(buffer)
          .pipe(stream);
      });

    const result = await upload();

    user.avatar = result.secure_url;

    await user.save();

    return NextResponse.json({
      message: "Avatar updated",
      avatar: result.secure_url,
    });
  } catch (err) {
    if(err instanceof ApiError)return NextResponse.json({message:err.message},{status:err.status});
    console.error(err);

    return NextResponse.json(
      {
        message: "Failed to upload avatar",
      },
      {
        status: 500,
      }
    );
  }
}