import { SearchInputError } from "./savedSearchCriteria.js";
export const publicListings={approvalStatus:"approved",listingStatus:"available"};
export const listingFields="title city state address propertyType listingType priceLabel priceValue areaSqFt beds baths furnishing facing amenities images.url location";
export function propertyIds(values,max=20) {
 if(!Array.isArray(values)||values.length>max||values.some(v=>typeof v!=="string"||!/^[a-f0-9]{24}$/i.test(v))) throw new SearchInputError("Invalid property selection");
 return [...new Set(values.map(v=>v.toLowerCase()))];
}
export function listName(value) {
 if(typeof value!=="string"||!value.trim()||value.trim().length>80)throw new SearchInputError("Enter a collection name (1–80 characters)");
 return value.trim();
}
export function visitSlot(value,now=Date.now()) {
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:(00|30):00\+05:30$/.test(value))throw new SearchInputError("Choose a 30-minute slot in IST");
 const date=new Date(value);
 if(!Number.isFinite(+date)||new Date(+date+19800000).toISOString().slice(0,19)!==value.slice(0,19)||+date<=now||+date>now+90*86400000)throw new SearchInputError("Choose a valid future slot within 90 days");
 return date;
}
export function visitTransition(status,action,side,started) {
 if(action==="confirm"&&side==="host"&&status==="requested"&&!started)return "confirmed";
 if(action==="decline"&&side==="host"&&status==="requested")return "declined";
 if(action==="cancel"&&["buyer","host"].includes(side)&&["requested","confirmed"].includes(status))return "cancelled";
 if(action==="complete"&&side==="host"&&status==="confirmed"&&started)return "completed";
 if(action==="reschedule"&&side==="buyer"&&["requested","confirmed"].includes(status)&&!started)return "requested";
 throw new SearchInputError("This action is not available for this visit");
}
export function summarizePrices(properties) {
 const values=properties.filter(p=>Number.isFinite(p.priceValue)&&p.priceValue>0).map(p=>p.priceValue).sort((a,b)=>a-b);
 const middle=Math.floor(values.length/2);
 const perArea=properties.filter(p=>Number.isFinite(p.priceValue)&&p.priceValue>0&&Number.isFinite(p.areaSqFt)&&p.areaSqFt>0).map(p=>p.priceValue/p.areaSqFt).sort((a,b)=>a-b);
 const median=a=>a.length?(a.length%2?a[Math.floor(a.length/2)]:(a[a.length/2-1]+a[a.length/2])/2):null;
 return {count:properties.length,pricedCount:values.length,median:median(values),min:values[0]??null,max:values.at(-1)??null,medianPerSqFt:median(perArea),areaSample:perArea.length};
}
