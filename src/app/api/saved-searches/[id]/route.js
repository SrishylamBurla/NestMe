import mongoose from "mongoose";
import SavedSearch from "@/models/SavedSearch";
import { authenticated,response,jsonBody,publicSearch } from "@/lib/savedSearchApi";
import { normalizeSearchName,normalizeSavedCriteria,SearchInputError,MAX_TRACKED,snapshot } from "@/lib/savedSearchCriteria";
import { matchSearch,ensureAlertProfile } from "@/lib/propertyAlerts";
export const dynamic="force-dynamic";
const getWhere=async(ctx,user)=>{
  const {id}=await ctx.params;
  if(!mongoose.isObjectIdOrHexString(id)) throw new SearchInputError("Invalid search ID");
  return {_id:id,user:user._id};
};
export const GET=authenticated(async(req,ctx,user)=>{
  const search=await SavedSearch.findOne(await getWhere(ctx,user)).lean();
  return search?response({search}):response({message:"Search not found"},404);
});
export const PATCH=authenticated(async(req,ctx,user)=>{
  const where=await getWhere(ctx,user), body=await jsonBody(req);
  const existing=await SavedSearch.findOne(where).lean();
  if(!existing) return response({message:"Search not found"},404);
  const changes={};
  if("name" in body) changes.name=normalizeSearchName(body.name);
  if("criteria" in body) changes.criteria=normalizeSavedCriteria(body.criteria);
  if("alertsEnabled" in body) {
    if(typeof body.alertsEnabled!=="boolean") throw new SearchInputError("Invalid alertsEnabled");
    changes.alertsEnabled=body.alertsEnabled;
  }
  if(!Object.keys(changes).length) throw new SearchInputError("No changes supplied");
  if("criteria" in changes||("alertsEnabled" in changes&&changes.alertsEnabled!==existing.alertsEnabled)) {
    const enabled=changes.alertsEnabled??existing.alertsEnabled;
    await ensureAlertProfile(user._id);
    const properties=enabled?await matchSearch(changes.criteria??existing.criteria):[];
    const broad=properties.length>MAX_TRACKED;
    Object.assign(changes,{initialized:enabled&&!broad,snapshot:enabled&&!broad?snapshot(properties):[],trackingStatus:broad?"too-broad":"ready",lastCheckedAt:enabled?new Date():null});
  }
  const search=await SavedSearch.findOneAndUpdate({...where,revision:existing.revision},{$set:changes,$inc:{revision:1}},{new:true,runValidators:true});
  return search?response({search:publicSearch(search)}):response({message:"Search changed. Refresh and try again."},409);
});
export const DELETE=authenticated(async(req,ctx,user)=>{
  const deleted=await SavedSearch.findOneAndDelete(await getWhere(ctx,user));
  return deleted?response({success:true}):response({message:"Search not found"},404);
});
