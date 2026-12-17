import { buildPropertySearchQuery, MapQueryError } from "@/lib/propertyMapQuery";
import { createListingAtomically } from "@/lib/listingQuota";
import { ApiError, rateLimit } from "@/lib/apiProtection";
import { normalizeLocation, normalizePrice, PropertyInputError } from "@/lib/propertyValidation";
import { getAuthUser } from "@/lib/getAuthUser";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Property from "@/models/Property";
import User from "@/models/User";
import Notification from "@/models/Notification";
import { propertyUnderReviewTemplate } from "@/lib/propertyUnderReviewTemplate";
import { sendEmail } from "@/lib/sendEmail";
import cloudinary from "@/lib/cloudinary";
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
    const properties=await Property.find(query).sort(sort).skip((page-1)*limit).limit(limit+1).select("title description listingType propertyType approvalStatus listingStatus priceLabel priceValue pricePerSqFt city state address location beds baths areaSqFt furnishing facing images amenities owner agent viewsCount createdAt updatedAt").populate({path:"agent",select:"user designation city verified rating",populate:{path:"user",select:"name avatar"}}).lean().maxTimeMS(8000);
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
    if(Number(req.headers.get("content-length")||0)>32*1024*1024)return NextResponse.json({message:"Request too large"},{status:413});
    /* ==============================
       📦 READ FORM DATA
    ============================== */
    const formData = await req.formData();

    const location = normalizeLocation(formData.get("lat"), formData.get("lng"));
    const price = normalizePrice(formData.get("priceLabel"), formData.get("priceValue"));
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
    for (const file of imageFiles) {
      if (!file || typeof file==="string" || !file.name || !["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>5*1024*1024 || file.size===0)
        return NextResponse.json({message:"Use JPG, PNG or WebP images under 5 MB"},{status:400});
    }
    for (const file of imageFiles) {
      const buffer = Buffer.from(await file.arrayBuffer());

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
      listingType: formData.get("listingType"),
      propertyType: formData.get("propertyType"),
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
      listingStatus: String(formData.get("listingStatus") || "available").toLowerCase(),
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
              <p><b>${property.title}</b> submitted by ${user.name}</p>
              <p><b>City:</b> ${property.city}</p>
              <p><b>Price:</b> ₹${property.priceLabel || property.priceValue}</p>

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
