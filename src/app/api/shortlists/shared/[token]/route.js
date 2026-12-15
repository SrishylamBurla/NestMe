import connectDB from "@/lib/db";
import Shortlist from "@/models/Shortlist";
import {createHash} from "node:crypto";
import {visibleProperties} from "@/lib/publicProperties";
import {response} from "@/lib/savedSearchApi";
export const dynamic="force-dynamic";
export async function GET(req,ctx){
 const {token}=await ctx.params;
 if(!/^[a-f0-9]{64}$/.test(token))return response({message:"Collection not found"},404);
 try{await connectDB();const list=await Shortlist.findOne({shareHash:createHash("sha256").update(token).digest("hex")}).select("name properties").lean();
 return list?response({name:list.name,properties:await visibleProperties(list.properties.map(String))}):response({message:"Collection not found"},404);
 }catch(e){console.error("SHARED LIST",e);return response({message:"Unable to load collection"},500)}
}
