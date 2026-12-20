import SiteVisit from "@/models/SiteVisit";
import Property from "@/models/Property";
import AgentProfile from "@/models/AgentProfile";
import {authenticated,response,jsonBody} from "@/lib/savedSearchApi";
import {propertyIds,visitSlot,publicListings} from "@/lib/discoveryRules";
import {visitList,saveVisitEvent} from "@/lib/siteVisitApi";
import {SearchInputError} from "@/lib/savedSearchCriteria";
export const dynamic="force-dynamic";
export const GET=authenticated(async(req,ctx,user)=>response({userId:String(user._id),visits:await visitList(user)}));
export const POST=authenticated(async(req,ctx,user)=>{
 const body=await jsonBody(req), id=propertyIds([body.propertyId],1)[0],startsAt=visitSlot(body.startsAt);
 if(typeof body.phone!=="string"||!/^\+?[\d\s-]{8,18}$/.test(body.phone.trim())||body.phone.replace(/\D/g,"").length<8)throw new SearchInputError("Enter a valid contact number");
 if(body.note!==undefined&&(typeof body.note!=="string"||body.note.length>500))throw new SearchInputError("Note must be at most 500 characters");
 const property=await Property.findOne({_id:id,...publicListings}).select("owner agent").lean();
 if(!property)return response({message:"Property unavailable"},404);
 const agent=property.agent?await AgentProfile.findById(property.agent).select("user").lean():null;
 const host=agent?.user||property.owner;
 if(!host||String(host)===String(user._id)||String(property.owner)===String(user._id))return response({message:"You cannot request a visit to your own listing"},400);
 try {
   const visit = await saveVisitEvent(async session => {
     const [created] = await SiteVisit.create([{property:id,buyer:user._id,host,startsAt,
       phone:body.phone.trim(),note:body.note||""}], {session});
     return created;
   }, host, "New site visit request");
   return response({visit},201);
 }
 catch(e){if(e.code===11000)return response({message:"A visit already exists for this slot"},409);throw e}
});
