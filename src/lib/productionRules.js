export const escapeRegex = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function integer(value, fallback, min, max) {
 const n=Number(value); return value===null||value===""||!Number.isFinite(n)?fallback:Math.max(min,Math.min(max,Math.floor(n)));
}
export function emailAddress(value) {
 return typeof value==="string"&&value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())?value.trim().toLowerCase():null;
}
export function accountActive(user){return !!user&&(!user.accountStatus||user.accountStatus==="active");}
export function validUpload(file) {
 return !!file&&typeof file.arrayBuffer==="function"&&file.size>0&&file.size<=5*1024*1024&&["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type);
}
export function uploadSignature(bytes,type) {
 const b=Buffer.from(bytes);
 return type==="image/jpeg"?b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255:
 type==="image/png"?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):
 type==="image/webp"?b.subarray(0,4).toString()==="RIFF"&&b.subarray(8,12).toString()==="WEBP":
 type==="application/pdf"?b.subarray(0,5).toString()==="%PDF-":false;
}
export function rateWindow(now,seconds){return Math.floor(now/(seconds*1000));}
export function monthKeys(now=new Date(),n=6){
 const d=new Date(+now+19800000);
 return Array.from({length:n},(_,i)=>new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-n+1+i,1)).toISOString().slice(0,7));
}
export function statusCounts(rows){return Object.fromEntries(rows.map(r=>[r._id??"unknown",r.count]));}
export function percentage(n,d){return d>0?Math.round(n/d*1000)/10:0;}
