import connectDB from "@/lib/db";
import {response} from "@/lib/savedSearchApi";
import {propertyIds} from "@/lib/discoveryRules";
import {visibleProperties} from "@/lib/publicProperties";
export const dynamic="force-dynamic";
export async function GET(req){
 let ids;try{ids=propertyIds(new URL(req.url).searchParams.getAll("id"),4)}catch(e){return response({message:e.message},400)}
 if(!ids.length)return response({properties:[]});
 try{await connectDB();return response({properties:await visibleProperties(ids)})}catch(e){console.error("COMPARE",e);return response({message:"Unable to load comparison"},500)}
}
