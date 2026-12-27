function purposeReview({ title, listingType }) {
  if (typeof title !== 'string' || !['sale', 'rent', 'lease'].includes(listingType)) return null;
  const text = title.trim().replace(/\s+/g, ' ').toLowerCase();
  const matches = [...text.matchAll(/\bfor (sale|rent|lease)\b/g)];
  if (!matches.length) return null;
  const expected = matches[0][1];
  const ambiguous = matches.length > 1 || /\b(?:not|except|or|and|no) for (sale|rent|lease)\b|\bfor (sale|rent|lease) *(?:or |and |\/|&)/.test(text);
  if (ambiguous) return { blocking: false, message: 'Check the purpose in this title before publishing.' };
  if (expected === listingType) return null;
  const suffix = text.slice(matches[0].index + matches[0][0].length);
  if (!/^[.!]*$/.test(suffix)) {
    if (!/^ (in|at|near) .+/.test(suffix)) return null;
    return { blocking: false, message: 'Check the title and selected listing purpose.' };
  }
  return { blocking: true, message: 'Title says “for ' + expected + '” but the listing is set to ' + listingType + '. Edit the title or change the purpose.' };
}
function amountOf(label) {
 const raw=String(label??'').trim().replace(/^₹\s*|^rs\.?\s*/i,'')
 const m=raw.match(/^(\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(\.\d+)?\s*(cr(?:ore)?s?|l(?:ac|akh)?s?|k|thousand)?$/i)
 if(!m)return null
 const scale=({c:1e7,l:1e5,k:1000,t:1000})[m[3]?.toLowerCase()[0]]||1
 const value=Number(m[1].replace(/,/g,'')+(m[2]||''))*scale
 return Number.isFinite(value)?Math.round(value*100)/100:null
}
function accurate(p){
 const v=p.priceValue
 if(!['number','string'].includes(typeof v)||!/^\d+(?:\.\d+)?$/.test(String(v).trim())||!(Number(v)>0)||Number(v)>Number.MAX_SAFE_INTEGER)return false
 if(!String(p.priceLabel??'').trim())return true
 const amount=amountOf(p.priceLabel)
 return amount!==null&&amount>0&&Math.abs(amount-Number(v))<=0.01
}
function checks(p){
 const flags=[]
 function flag(kind,message,blocking=true){flags.push({kind,message,blocking})}
 if(!accurate(p))flag('price','Confirm the rupee amount and price label.')
 const review = purposeReview(p);
  if (review) flag('purpose', review.message, review.blocking);
  const {lat,lng}=p.location||{}
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85.051129||Math.abs(lng)>180||(!lat&&!lng))flag('pin','Place a valid map pin.')
 else if(String(p.city||'').trim().toLowerCase()==='hyderabad'&& (lat<17.1||lat>17.7||lng<78.1||lng>78.8))flag('pin','Pin outside the usual Hyderabad search area. Check the address.',false)
 const images=Array.isArray(p.images)?p.images:[]
 const urls=images.map(i=>typeof i==='string'?i:i?.url||i?.secure_url).filter(u=>typeof u==='string'&&/^https:\/\/[a-z0-9.-]+(?::\d+)?\/[^\s]+$/i.test(u.trim()))
 if(!urls.length)flag('photo','Add a valid HTTPS photo.')
 else if(urls.length!==images.length)flag('photo','Replace incomplete photo links.',false)
 else if(new Set(urls.map(u=>u.trim())).size<urls.length)flag('photo','Remove duplicate photo links.',false)
 if((['plot','commercial'].includes(p.propertyType)&&Number(p.beds)>0)||(p.propertyType==='plot'&&Number(p.baths)>0))flag('details','Review room counts for this property type.',false)
 return flags
}
export {purposeReview,amountOf,accurate,checks}
