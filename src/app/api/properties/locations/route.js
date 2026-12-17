import { rateLimit, clientKey } from "@/lib/apiProtection";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Property from "@/models/Property";
import { escapeSearch } from "@/lib/exploreLocalities";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = {"Cache-Control":"no-store"};

export async function GET(req) {
  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (q.length > 100) return NextResponse.json({message:"Search is too long"}, {status:400,headers});
  if (q.length === 1) return NextResponse.json({locations:[]}, {headers});
  try {
    const denied=await rateLimit("public-locations",clientKey(req),180,60);if(denied)return denied;
    await connectDB();
    const match = {
      approvalStatus:"approved", listingStatus:"available",
      city:{$type:"string",$ne:""}, state:{$type:"string",$ne:""},
      "location.lat":{$type:"number",$gte:-90,$lte:90},
      "location.lng":{$type:"number",$gte:-180,$lte:180},
      $nor:[{"location.lat":0,"location.lng":0}],
    };
    const regex = {$regex:escapeSearch(q),$options:"i"};
    const group = (address) => [
      {$group:{_id:{city:"$city",state:"$state",address:address?"$address":{$literal:""}},
        count:{$sum:1},north:{$max:"$location.lat"},south:{$min:"$location.lat"},
        east:{$max:"$location.lng"},west:{$min:"$location.lng"}}},
      {$sort:{count:-1,"_id.city":1,"_id.state":1,"_id.address":1}},{$limit:8},
      {$project:{_id:0,city:"$_id.city",state:"$_id.state",address:"$_id.address",count:1,
        bounds:{north:"$north",south:"$south",east:"$east",west:"$west"}}},
    ];
    const [data] = await Property.aggregate([
      {$match:match},
      {$facet:{
        cities:[...(q?[{$match:{$or:[{city:regex},{state:regex}]}}]:[]),...group(false)],
        areas:[{$match:{address:{$type:"string",$ne:""},...(q?{$or:[{address:regex},{city:regex},{state:regex}]}:{})}},...group(true)],
      }},
    ]).option({maxTimeMS:5000});
    const locations = [...(data?.cities || []),...(data?.areas || [])]
      .filter(p=>p.city?.trim()&&p.state?.trim()&&p.city.length<=150&&p.state.length<=150&&typeof p.address==="string"&&p.address.length<=200);
    return NextResponse.json({locations},{headers});
  } catch(error) {
    console.error("PROPERTY LOCATION SEARCH:",error);
    return NextResponse.json({message:"Unable to load location suggestions"},{status:500,headers});
  }
}
