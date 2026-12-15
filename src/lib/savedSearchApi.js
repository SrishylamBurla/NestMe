import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/getAuthUser";
import { SearchInputError } from "@/lib/savedSearchCriteria";
export const response=(body,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
export function authenticated(handler) {
  return async (req,ctx)=>{
    try {
      const user=await getAuthUser(req);
      if(!user) return response({message:"Unauthorized"},401);
      return await handler(req,ctx,user);
    } catch(e) {
      if(e instanceof SearchInputError || e instanceof SyntaxError) return response({message:e instanceof SyntaxError?"Invalid JSON":e.message},400);
      console.error("SAVED SEARCH:",e);
      return response({message:"Unable to complete request"},500);
    }
  };
}
export async function jsonBody(req) {
  const text=await req.text();
  if(text.length>24000) throw new SearchInputError("Request is too large");
  const value=JSON.parse(text);
  if(!value||typeof value!=="object"||Array.isArray(value)) throw new SearchInputError("Expected an object");
  return value;
}
export function publicSearch(search) {
  const {snapshot,initialized,...safe}=search.toObject?search.toObject():search;
  return safe;
}
