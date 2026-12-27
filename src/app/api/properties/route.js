import { listingPayload, applyListingPayload } from "@/lib/propertyListPayload";
import { purposeReview } from "@/lib/propertyChecks";
import { escapeHtml } from "@/lib/emailSecurity";
import { buildPropertySearchQuery, MapQueryError } from "@/lib/propertyMapQuery";
import { createListingAtomically } from "@/lib/listingQuota";
import { ApiError, rateLimit, readMultipart } from "@/lib/apiProtection";
import { normalizeLocation, normalizeListingPrice, normalizeListingDetails, PropertyInputError } from "@/lib/propertyValidation";
import { getAuthUser } from "@/lib/getAuthUser";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Property from "@/models/Property";
import User from "@/models/User";
import Notification from "@/models/Notification";
import { propertyUnderReviewTemplate } from "@/lib/propertyUnderReviewTemplate";
import { sendEmail } from "@/lib/sendEmail";
import cloudinary from "@/lib/cloudinary";
import { validatedFileBuffer } from "@/lib/uploadSecurity";
import streamifier from "streamifier";
import { sendNotification } from "@/lib/socket";

//GET – LIST PROPERTIES
export async function GET(req) {
  try {
    await connectDB();

    const {searchParams}=new URL(req.url);
    // Existing mobile clients retain their response shape and page size.
    const page=Number(searchParams.get("page")||1),limit=Number(searchParams.get("limit")||8);
    if(!Number.isInteger(page)||page<1||page>1000||!Number.isInteger(limit)||limit<1||limit>20)return NextResponse.json({message:"Invalid pagination"},{status:400});
    const {query,sort}=buildPropertySearchQuery(searchParams);
    const exclude=searchParams.get("exclude");
    if(exclude&&/^[a-f0-9]{24}$/i.test(exclude))query._id={$ne:exclude};
    const records=Property.find(query).sort(sort).skip((page-1)*limit).limit(limit+1);
    const properties=await applyListingPayload(records,listingPayload(searchParams)).lean().maxTimeMS(8000);
    const hasMore=properties.length>limit;
    if(hasMore)properties.pop();
    return NextResponse.json({properties,page,hasMore},{headers:{"Cache-Control":"no-store"}});
  } catch (error) {
    if(error instanceof MapQueryError)return NextResponse.json({message:error.message},{status:400});
    console.error("GET PROPERTIES ERROR:", error);
    return NextResponse.json(
      { message: "Failed to fetch properties" },
      { status: 500 },
    );
  }
}

// POST – ADD PROPERTY

export async function POST(req) {
  let uploadedImages=[];
  let committed=false;
  try {
    await connectDB();

    /* ==============================
       🔐 AUTH CHECK
    ============================== */
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

    /* ==============================
       🛑 LIMIT NORMAL USERS TO 1
    ============================== */
    if (user.role === "user") {
      const existingCount = await Property.countDocuments({
        owner: user._id,
      });

      if (existingCount >= 1) {
        return NextResponse.json(
          { message: "Upgrade to agent to post multiple properties" },
          { status: 403 },
        );
      }
    }

    const denied=await rateLimit("property-create",user._id,30);if(denied)return denied;
    /* ==============================
       📦 READ FORM DATA
    ============================== */
    const formData = await readMultipart(req, 32 * 1024 * 1024);
    const review = purposeReview({
      title: formData.get("title"),
      listingType: formData.get("listingType"),
    });
    if (review?.blocking) {
      return NextResponse.json({ message: review.message, field: "title" }, { status: 400 });
    }


    const location = normalizeLocation(formData.get("lat"), formData.get("lng"));
    const price = normalizeListingPrice(formData.get("priceLabel"), formData.get("priceValue"));
    const fields = Object.fromEntries(["propertyType","listingType","listingStatus","areaSqFt","beds","baths","furnishing"].map(key => [key, formData.get(key)]));
    const details = normalizeListingDetails(fields, price.priceValue);
    const imageFiles = formData.getAll("images");

    /* ==============================
       🛡 IMAGE VALIDATION
    ============================== */

    if (imageFiles.length > 6) {
      return NextResponse.json(
        { message: "Maximum 6 images allowed" },
        { status: 400 },
      );
    }



    /* ==============================
       ☁️ UPLOAD IMAGES TO CLOUDINARY
    ============================== */
    // Validate every file before sending any bytes to Cloudinary.
    const imageBuffers = await Promise.all(imageFiles.map(file => validatedFileBuffer(file)));
    for (const buffer of imageBuffers) {

      const uploadFromBuffer = () =>
        new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder: `NestMe`,
              transformation: [
                { width: 1200, crop: "limit" }, // auto resize
                { quality: "auto" }, // auto compression
              ],
            },
            (error, result) => {
              if (result) resolve(result);
              else reject(error);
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
    

    /* ==============================
       🏠 CREATE PROPERTY
    ============================== */
    const property = await createListingAtomically(user._id,{
      title: formData.get("title"),
      description: formData.get("description"),
      ...price,
      ...details,
      facing: formData.get("facing"),
      address: formData.get("address"),
      city: formData.get("city"),
      state: formData.get("state"),
      amenities: formData.getAll("amenities[]"),
      location,
      images: uploadedImages,
    });
    committed=true;
    // Never broadcast unapproved properties. Notification failure must not undo a successful listing.
    try {
    /* ==============================
       🔔 USER NOTIFICATION
    ============================== */
    await Notification.create({
      user: user._id,
      title: "Property Under Review ⏳",
      message: `Your property "${property.title}" is under admin review.`,
      type: "property-created",
      entityId: property._id,
      link: "/my-properties",
    });

    // Real-time notification (only if Socket.IO is initialized)
    sendNotification(user._id.toString(), {
      title: "Property Under Review ⏳",
      message: `Your property "${property.title}" is under admin review.`,
      type: "property-created",
      link: "/my-properties",
    });

    /* ==============================
       🔔 ADMIN NOTIFICATIONS
    ============================== */
    const admins = await User.find({ role: "admin" }).select("_id email name");

    if (admins.length) {
      for (const admin of admins) {
        const notification = await Notification.create({
          user: admin._id,
          title: "New Property Pending Approval",
          message: `New property "${property.title}" submitted by ${user.name}`,
          type: "system",
          entityId: property._id,
          link: "/admin/properties",
        });

        sendNotification(admin._id.toString(), notification);
        //                 or
        // sendNotification(admin._id.toString(), {
        //   title: "New Property Pending Approval",
        //   message: `New property "${property.title}" submitted by ${user.name}`,
        //   type: "system",
        //   link: "/admin/properties",
        // });
      }
    }

    /* ==============================
       📧 EMAIL TO USER
    ============================== */
    if (user.email) {
      try {
        await sendEmail({
          to: user.email,
          subject: "Your Property is Under Review ⏳",
          html: propertyUnderReviewTemplate({
            userName: user.name,
            propertyTitle: property.title,
          }),
        });
      } catch (err) {
        console.error("User email failed:", err.message);
      }
    }

    /* ==============================
       📧 EMAIL TO ADMINS
    ============================== */
    for (const admin of admins) {
      if (!admin.email) continue;

      try {
        await sendEmail({
          to: admin.email,
          subject: "New Property Awaiting Approval 🏠",
          html: `
            <div style="font-family: Arial; padding:20px;">
              <h2>New Property Submitted</h2>
              <p><b>${escapeHtml(property.title)}</b> submitted by ${escapeHtml(user.name)}</p>
              <p><b>City:</b> ${escapeHtml(property.city)}</p>
              <p><b>Price:</b> ₹${escapeHtml(property.priceLabel || property.priceValue)}</p>

              <a href="${process.env.CLIENT_URL}/admin/properties"
                style="padding:10px 16px; margin-top:20px; background:#4f46e5; color:white; text-decoration:none; border-radius:6px;">
                Review Property
              </a>

              <p style="margin-top:30px; font-size:12px; color:#888;">
                NestMe Admin Notification
              </p>
            </div>
          `,
        });
      } catch (err) {
        console.error("Admin email failed:", err.message);
      }
    }

    } catch (err) { console.error("Property notification delivery failed",err.name); }
    return NextResponse.json(property, { status: 201 });
  } catch (error) {
    if(!committed) await Promise.allSettled(uploadedImages.map(img=>cloudinary.uploader.destroy(img.public_id)));
    if(error instanceof ApiError)return NextResponse.json({message:error.message},{status:error.status});
    if (error instanceof PropertyInputError || error.name === "ValidationError") return NextResponse.json({ message: error.message }, { status: 400 });
    console.error(error);

    return NextResponse.json(
      { message: "Unable to create property" },
      { status: 500 },
    );
  }
}
