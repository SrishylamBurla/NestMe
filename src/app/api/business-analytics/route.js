import {getAuthUser} from "@/lib/getAuthUser";
import {json} from "@/lib/apiProtection";
import Property from "@/models/Property";
import Lead from "@/models/Lead";
import SiteVisit from "@/models/SiteVisit";
import AgentProfile from "@/models/AgentProfile";
import User from "@/models/User";
import {monthKeys,statusCounts,percentage} from "@/lib/productionRules";
export const dynamic="force-dynamic";
export async function GET(req){
 try{
 const user=await getAuthUser(req);
 if(!user)return json({message:"Unauthorized"},401);
 if(!["admin","agent"].includes(user.role))return json({message:"Forbidden"},403);
 const admin=user.role==="admin";
 const profile=admin?null:await AgentProfile.findOne({user:user._id}).select("_id").lean();
 if(!admin&&!profile)return json({message:"Agent profile not found"},404);
 const propertyScope=admin?{}:{agent:profile._id},leadScope=admin?{}:{agent:profile._id},visitScope=admin?{}:{host:user._id};
 const months=monthKeys(), start=new Date(`${months[0]}-01T00:00:00+05:30`);
 const group=(M,scope,field)=>M.aggregate([{$match:scope},{$group:{_id:`$${field}`,count:{$sum:1}}}]).option({maxTimeMS:5000});
 const trend=(M,scope)=>M.aggregate([{$match:{...scope,createdAt:{$gte:start}}},{$group:{_id:{$dateToString:{format:"%Y-%m",date:"$createdAt",timezone:"Asia/Kolkata"}},count:{$sum:1}}}]).option({maxTimeMS:5000});
 const [p,l,v,views,lt,vt,top,users,agents]=await Promise.all([
 group(Property,propertyScope,"approvalStatus"),group(Lead,leadScope,"status"),group(SiteVisit,visitScope,"status"),
 Property.aggregate([{$match:propertyScope},{$group:{_id:null,count:{$sum:"$viewsCount"}}}]).option({maxTimeMS:5000}),
 trend(Lead,leadScope),trend(SiteVisit,visitScope),
 Property.find(propertyScope).select("title city priceLabel viewsCount leadsCount listingStatus approvalStatus").sort({viewsCount:-1,_id:1}).limit(5).lean().maxTimeMS(5000),
 admin?User.countDocuments({role:"user"}).maxTimeMS(5000):null,admin?User.countDocuments({role:"agent"}).maxTimeMS(5000):null
 ]);
 const properties=statusCounts(p),leads=statusCounts(l),visits=statusCounts(v);
 const sum=o=>Object.values(o).reduce((a,b)=>a+b,0), lc=sum(leads);
 return json({role:user.role,users,agents,properties,leads,visits,totals:{properties:sum(properties),leads:lc,visits:sum(visits),views:views[0]?.count||0},closedLeadRate:percentage(leads.closed||0,lc),months:months.map(month=>({month,leads:lt.find(x=>x._id===month)?.count||0,visits:vt.find(x=>x._id===month)?.count||0})),top});
 }catch(e){console.error("BUSINESS ANALYTICS",e.message);return json({message:"Analytics unavailable"},500);}
}
