import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/getAuthUser";
import { SearchInputError } from "@/lib/savedSearchCriteria";
import { ApiError, readJsonBody } from "@/lib/requestSecurity";
export const response=(body,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
export function authenticated(handler) {
  return async (req,ctx)=>{
    try {
      const user=await getAuthUser(req);
      if(!user) return response({message:"Unauthorized"},401);
      return await handler(req,ctx,user);
    } catch(e) {
      if(e instanceof ApiError)return response({message:e.message},e.status);
      if(e instanceof SearchInputError || e instanceof SyntaxError) return response({message:e instanceof SyntaxError?"Invalid JSON":e.message},400);
      console.error("SAVED SEARCH:",e);
      return response({message:"Unable to complete request"},500);
    }
  };
}
export const jsonBody = req => readJsonBody(req, 24000);
export function publicSearch(search) {
  const {snapshot,initialized,...safe}=search.toObject?search.toObject():search;
  return safe;
}
