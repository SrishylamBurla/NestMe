import Shortlist from "@/models/Shortlist";
import {authenticated,response,jsonBody} from "@/lib/savedSearchApi";
import {propertyIds,listName} from "@/lib/discoveryRules";
import {visibleProperties} from "@/lib/publicProperties";
import {randomBytes,createHash} from "node:crypto";
import {SearchInputError} from "@/lib/savedSearchCriteria";
export const dynamic="force-dynamic";
async function where(ctx,user){const {id}=await ctx.params;return {_id:propertyIds([id],1)[0],user:user._id}}
export const GET=authenticated(async(req,ctx,user)=>{
 const list=await Shortlist.findOne(await where(ctx,user)).lean();
 return list?response({shortlist:list,properties:await visibleProperties(list.properties.map(String))}):response({message:"Shortlist not found"},404);
});
export const PATCH=authenticated(async(req,ctx,user)=>{
 const filter=await where(ctx,user),body=await jsonBody(req),set={};let token;
 if("name" in body)set.name=listName(body.name);
 if("properties" in body){const ids=propertyIds(body.properties);if((await visibleProperties(ids)).length!==ids.length)return response({message:"Only available approved listings can be added"},400);set.properties=ids;}
 if("share" in body&&typeof body.share!=="boolean")throw new SearchInputError("Invalid share setting");
 const unset={};if(body.share===true){token=randomBytes(32).toString("hex");set.shareHash=createHash("sha256").update(token).digest("hex");}
 if(body.share===false)unset.shareHash=1;
 if(!Object.keys(set).length&&!Object.keys(unset).length)throw new SearchInputError("No changes supplied");
 const list=await Shortlist.findOneAndUpdate(filter,{...(Object.keys(set).length?{$set:set}:{}),...(Object.keys(unset).length?{$unset:unset}:{})},{new:true,runValidators:true}).lean();
 return list?response({shortlist:list,...(token?{sharePath:"/shortlists/shared/"+token}:{})}):response({message:"Shortlist not found"},404);
});
export const DELETE=authenticated(async(req,ctx,user)=>response({success:!!await Shortlist.findOneAndDelete(await where(ctx,user))}));
