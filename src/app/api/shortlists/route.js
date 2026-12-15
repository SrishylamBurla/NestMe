import Shortlist from "@/models/Shortlist";
import {authenticated,response,jsonBody} from "@/lib/savedSearchApi";
import {propertyIds,listName} from "@/lib/discoveryRules";
import {visibleProperties} from "@/lib/publicProperties";
export const dynamic="force-dynamic";
export const GET=authenticated(async(req,ctx,user)=>{
 const docs=await Shortlist.find({user:user._id}).sort({createdAt:-1}).limit(10).lean();
 return response({shortlists:docs});
});
export const POST=authenticated(async(req,ctx,user)=>{
 const body=await jsonBody(req), name=listName(body.name), ids=propertyIds(body.properties??[]);
 if((await visibleProperties(ids)).length!==ids.length)return response({message:"Only available approved listings can be added"},400);
 const occupied=new Set((await Shortlist.find({user:user._id}).select("slot").lean()).map(s=>s.slot));
 for(let slot=0;slot<10;slot++){if(occupied.has(slot))continue;try{
 const list=await Shortlist.create({user:user._id,name,slot,properties:ids});return response({shortlist:list},201);
 }catch(e){if(e.code!==11000)throw e;}}
 return response({message:"Maximum 10 shortlists"},409);
});
