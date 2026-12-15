import { canEditMedia } from "@/lib/propertyDetails";
import { normalizeLocation, normalizePrice, PropertyInputError } from "@/lib/propertyValidation";
import { NextResponse } from "next/server";
import Property from "@/models/Property";
import connectDB from "@/lib/db";
import { getAuthUser } from "@/lib/getAuthUser";
import Notification from "@/models/Notification";
import AgentProfile from "@/models/AgentProfile";
import User from "@/models/User";
import Enquiry from "@/models/Enquiry";
import Lead from "@/models/Lead";
import mongoose from "mongoose";
import SavedProperty from "@/models/SavedProperty";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import cloudinary from "@/lib/cloudinary";
import streamifier from "streamifier";

export async function GET(req, context) {
  try {
    await connectDB();

    const { id } = await context.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: "Invalid property ID" },
        { status: 400 },
      );
    }

    const property = await Property.findById(id)
      .populate({
        path: "agent",
        populate: {
          path: "user",
          select: "name email avatar",
        },
      })
      .populate("owner", "name email avatar");
    // .populate("agent")
    // .populate("owner", "name email");

    if (!property) {
      return NextResponse.json(
        { message: "Property not found" },
        { status: 404 },
      );
    }

    const viewer=await getAuthUser(req);
    if(property.approvalStatus!=="approved"&&!canEditMedia(property,viewer))return NextResponse.json({message:"Property not found"},{status:404});
    if(property.approvalStatus==="approved"&&!canEditMedia(property,viewer)){
      await Property.updateOne({_id:id,approvalStatus:"approved"},{$inc:{viewsCount:1}},{timestamps:false});
      property.viewsCount=(property.viewsCount||0)+1;
    }
    /* ---------------- CHECK IF SAVED ---------------- */
    let isSaved = false;

    const cookieStore = await cookies(); // ✅ FIXED
    const token = viewer ? (cookieStore.get("token")?.value || req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]) : null;

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const saved = await SavedProperty.findOne({
          user: decoded.id,
          property: property._id,
        });

        isSaved = !!saved;
      } catch (err) {
        // ignore invalid token
      }
    }

    const propertyData = property.toObject();
    propertyData.isSaved = isSaved;
    if (property.approvalStatus !== "approved" && (property.floorPlanUrl || property.videoTourUrl || property.virtualTourUrl)) {
      if (!canEditMedia(property, viewer)) {
        delete propertyData.floorPlanUrl;
        delete propertyData.videoTourUrl;
        delete propertyData.virtualTourUrl;
      }
    }

    return NextResponse.json(propertyData);
  } catch (error) {
    console.error("PROPERTY FETCH ERROR:", error);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

export async function PUT(req, context) {
  try {
    await connectDB();

    const user = await getAuthUser(req);

    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ message: "Invalid ID" }, { status: 400 });
    }

    // ==============================
    // 📦 FORM DATA
    // ==============================

    const formData = await req.formData();
    const access = user.role === "admin" ? { _id: id } : user.role === "agent" && user.agentProfileId ? { _id: id, $or: [{ agent: user.agentProfileId }, { owner: user._id }] } : { _id: id, owner: user._id };
    const property = await Property.findOne(access);
    if (!property) return NextResponse.json({ message: "Property not found" }, { status: 404 });
    const location = normalizeLocation(
      formData.has("lat") ? formData.get("lat") : property.location?.lat,
      formData.has("lng") ? formData.get("lng") : property.location?.lng
    );
    const price = normalizePrice(formData.has("priceLabel") ? formData.get("priceLabel") : property.priceLabel, formData.has("priceValue") ? formData.get("priceValue") : property.priceValue);


    // ==============================
    // 🖼 HANDLE IMAGES
    // ==============================

    const imageFiles = formData.getAll("images");

    if (imageFiles.length > 6) return NextResponse.json({message:"Maximum 6 images allowed"}, {status:400});
    for (const image of imageFiles) {
      if (typeof image !== "string" && (!image.type?.startsWith("image/") || image.size > 5*1024*1024)) {
        return NextResponse.json({message:"Use images smaller than 5 MB"}, {status:400});
      }
    }
    let uploadedImages = [];

    for (const item of imageFiles) {
      // ============================
      // ✅ EXISTING IMAGE
      // ============================

      if (typeof item === "string") {
        try {
          const parsed = JSON.parse(item);

          if (parsed?.url) {
            const existing = property.images.find(img => img.url === parsed.url);
            if (existing) uploadedImages.push(existing);
          }

          continue;
        } catch {
          continue;
        }
      }

      // ============================
      // ✅ NEW FILE
      // ============================

      if (!item?.name) continue;

      const bytes = await item.arrayBuffer();

      const buffer = Buffer.from(bytes);

      const uploadFromBuffer = () =>
        new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder: "NestMe",
            },
            (error, result) => {
              if (result) {
                resolve(result);
              } else {
                reject(error);
              }
            },
          );

          streamifier.createReadStream(buffer).pipe(stream);
        });

      const result = await uploadFromBuffer();

      uploadedImages.push({
        url: result.secure_url,

        public_id: result.public_id,
      });
    }

    // ==============================
    // 🧾 BODY
    // ==============================

    const body = {
      title: formData.get("title"),

      description: formData.get("description"),

      propertyType: formData.get("propertyType"),

      listingType: formData.get("listingType"),

      listingStatus: (
        formData.get("listingStatus") || "available"
      ).toLowerCase(),

      ...price,

      pricePerSqFt: formData.get("pricePerSqFt"),

      beds: Number(formData.get("beds")),

      baths: Number(formData.get("baths")),

      areaSqFt: Number(formData.get("areaSqFt")),

      furnishing: formData.get("furnishing"),

      facing: formData.get("facing"),

      address: formData.get("address"),

      city: formData.get("city"),

      state: formData.get("state"),

      amenities: formData.getAll("amenities[]"),

      location,

      // ✅ IMPORTANT
      images: formData.has("images") ? uploadedImages : property.images,
    };

    if (user.role !== "admin") {
      body.approvalStatus = "pending";
      body.rejectionReason = "";
    }

    // ==============================
    // 💾 SAVE
    // ==============================

    Object.assign(property, body);

    await property.save();

    return NextResponse.json({
      success: true,
      property,
    });
  } catch (error) {
    if (error instanceof PropertyInputError || error.name === "ValidationError") return NextResponse.json({ message: error.message }, { status: 400 });
    console.error("UPDATE ERROR:", error);

    return NextResponse.json(
      {
        message: "Server error",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(req, context) {
  try {
    await connectDB();

    const { id } = await context.params;

    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ message: "Invalid ID" }, { status: 400 });
    }

    let property;

    if (user.role === "admin") {
      property = await Property.findById(id);
    } else if (user.role === "agent") {
      property = await Property.findOne({
        _id: id,
        agent: user.agentProfileId,
      });
    } else {
      property = await Property.findOne({ _id: id, owner: user._id });
    }

    if (!property) {
      return NextResponse.json(
        { message: "Property not found" },
        { status: 404 },
      );
    }

    for (const image of property.images || []) {
      if (image.public_id) {
        await cloudinary.uploader.destroy(image.public_id);
      }
    }

    await Promise.all([
      SavedProperty.deleteMany({ property: property._id }),

      Notification.deleteMany({
        entityId: property._id,
      }),

      Enquiry.deleteMany({
        property: property._id,
      }),

      Lead.deleteMany({
        property: property._id,
      }),
    ]);

    await property.deleteOne();

    await User.findByIdAndUpdate(property.owner, {
      $inc: { propertiesPosted: -1 },
    });

    return NextResponse.json({ message: "Property deleted" });
  } catch (error) {
    console.error("DELETE ERROR:", error);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
