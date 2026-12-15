import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getAuthUser } from "@/lib/getAuthUser";
import Property from "@/models/Property";
import { canEditMedia, safeMediaUrl } from "@/lib/propertyDetails";

export const runtime = "nodejs";
export async function PUT(req, context) {
  try {
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({message:"Unauthorized"},{status:401});
    const {id} = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({message:"Invalid property ID"},{status:400});
    const property = await Property.findById(id);
    if (!canEditMedia(property,user)) return NextResponse.json({message:"Property not found"},{status:404});
    const body = await req.json().catch(()=>null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({message:"Invalid media data"},{status:400});
    const fields = ["floorPlanUrl","videoTourUrl","virtualTourUrl"];
    const update = {};
    for (const key of fields) {
      if (!Object.hasOwn(body,key)) continue;
      if (typeof body[key] !== "string" || (body[key].trim() && !safeMediaUrl(body[key]))) return NextResponse.json({message:`${key} must be a valid HTTPS URL`},{status:400});
      update[key] = safeMediaUrl(body[key]);
    }
    if (!Object.keys(update).length) return NextResponse.json({message:"No media fields supplied"},{status:400});
    const access = user.role==="admin"?{_id:id}:user.role==="agent"&&user.agentProfileId?{_id:id,$or:[{owner:user._id},{agent:user.agentProfileId}]}:{_id:id,owner:user._id};
    if (user.role!=="admin") Object.assign(update,{approvalStatus:"pending",rejectionReason:""});
    const result = await Property.findOneAndUpdate(access,{$set:update},{new:true,runValidators:true}).select(fields.join(" ")+" approvalStatus").lean();
    if (!result) return NextResponse.json({message:"Property not found"},{status:404});
    return NextResponse.json({success:true,media:result});
  } catch(error) {
    console.error("PROPERTY MEDIA:",error);
    return NextResponse.json({message:"Unable to update media"},{status:500});
  }
}
