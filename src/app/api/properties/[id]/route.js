import { purposeReview } from "@/lib/propertyChecks";
import { publicPropertyAccess } from "@/lib/securityRules";
import { ApiError, rateLimit, readMultipart } from "@/lib/apiProtection";
import { normalizeLocation, normalizeListingPrice, normalizeListingDetails, PropertyInputError } from "@/lib/propertyValidation";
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
import cloudinary from "@/lib/cloudinary";
import { validatedFileBuffer } from "@/lib/uploadSecurity";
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

    const viewer=await getAuthUser(req);
    const property=await Property.findById(id).populate({path:"agent",select:"user designation city verified rating totalListings",populate:{path:"user",select:"name avatar"}}).populate("owner","name avatar").lean().maxTimeMS(8000);
    if(!publicPropertyAccess(property,viewer,property?.agent?.user?._id))return NextResponse.json({message:"Property not found"},{status:404});
    if(property.approvalStatus==="approved" && (!viewer||String(viewer._id)!==String(property.owner?._id))) {
      await Property.updateOne({_id:id,approvalStatus:"approved"},{$inc:{viewsCount:1}});
      property.viewsCount=(property.viewsCount||0)+1;
    }
    const isSaved=viewer?!!await SavedProperty.exists({user:viewer._id,property:id}):false;
    return NextResponse.json({...property,isSaved},{headers:{"Cache-Control":"no-store"}});
  } catch (error) {
    console.error("PROPERTY FETCH ERROR:", error);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

export async function PUT(req, context) {
  const newImageIds = [];
  let committed = false;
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

    const denied=await rateLimit("property-edit",user._id,40);if(denied)return denied;
    const access = user.role === "admin" ? { _id: id } : user.role === "agent" && user.agentProfileId ? { _id: id, $or: [{ agent: user.agentProfileId }, { owner: user._id }] } : { _id: id, owner: user._id };
    const property = await Property.findOne(access);
    if (!property) return NextResponse.json({ message: "Property not found" }, { status: 404 });
    const formData = await readMultipart(req, 32 * 1024 * 1024);
    const review = purposeReview({
      title: formData.get("title") ?? property.title,
      listingType: formData.get("listingType") ?? property.listingType,
    });
    if (review?.blocking) {
      return NextResponse.json({ message: review.message, field: "title" }, { status: 400 });
    }

    const location = normalizeLocation(
      formData.has("lat") ? formData.get("lat") : property.location?.lat,
      formData.has("lng") ? formData.get("lng") : property.location?.lng
    );
    const price = normalizeListingPrice(formData.has("priceLabel") ? formData.get("priceLabel") : property.priceLabel, formData.has("priceValue") ? formData.get("priceValue") : property.priceValue);
    const fields = Object.fromEntries(["propertyType","listingType","listingStatus","areaSqFt","beds","baths","furnishing"].map(key => [key, formData.has(key) ? formData.get(key) : property[key]]));
    const details = normalizeListingDetails(fields, price.priceValue);



    // ==============================
    // 🖼 HANDLE IMAGES
    // ==============================

    const imageFiles = formData.getAll("images");

    if (imageFiles.length > 6) return NextResponse.json({message:"Maximum 6 images allowed"}, {status:400});
    // Validate every file before making any external upload.
    const buffers = new Map();
    for (const image of imageFiles) {
      if (typeof image !== "string") buffers.set(image, await validatedFileBuffer(image));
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

      const buffer = buffers.get(item);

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
      newImageIds.push(result.public_id);

      uploadedImages.push({
        url: result.secure_url,

        public_id: result.public_id,
      });
    }

    // ==============================
    // 🧾 BODY
    // ==============================

    const body = {
      title: formData.has("title") ? formData.get("title") : property.title,

      description: formData.has("description") ? formData.get("description") : property.description,

      ...price,
      ...details,
      facing: formData.has("facing") ? formData.get("facing") : property.facing,

      address: formData.has("address") ? formData.get("address") : property.address,

      city: formData.has("city") ? formData.get("city") : property.city,

      state: formData.has("state") ? formData.get("state") : property.state,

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

    if (body.listingStatus !== property.listingStatus || body.address !== property.address ||
        body.city !== property.city || body.state !== property.state || body.listingType !== property.listingType) {
      property.availabilityConfirmedAt = null;
      property.markModified("availabilityConfirmedAt");
    }
    Object.assign(property, body);
    property.listingVerifiedAt = null;
    property.markModified("listingVerifiedAt");
    property.$inc("qualityRevision", 1);

    await property.save();
    committed = true;

    return NextResponse.json({
      success: true,
      property,
    });
  } catch (error) {
    if (!committed) await Promise.allSettled(newImageIds.map(id => cloudinary.uploader.destroy(id)));
    if (error instanceof ApiError) return NextResponse.json({ message: error.message }, { status: error.status });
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
         $or: [{owner:user._id},...(user.agentProfileId?[{agent:user.agentProfileId}]:[])],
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
