"use client";
import { useState } from "react";
import { safeMediaUrl } from "@/lib/propertyDetails";
import toast from "react-hot-toast";

export default function PropertyMedia({ property, editable, onSaved }) {
  const [editing,setEditing] = useState(false);
  const [busy,setBusy] = useState(false);
  const [form,setForm] = useState({floorPlanUrl:"",videoTourUrl:"",virtualTourUrl:""});
  const fields = [["floorPlanUrl","Floor plan"],["videoTourUrl","Video walkthrough"],["virtualTourUrl","Virtual tour"]];
  const visible = fields.filter(([key])=>safeMediaUrl(property[key]));
  if (!editable && !visible.length) return null;
  const submit = async e => {
    e.preventDefault(); setBusy(true);
    try {
      const response = await fetch(`/api/properties/${property._id}/media`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)});
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save media");
      await onSaved(); setEditing(false); toast.success(data.media?.approvalStatus==="pending"?"Media saved. Listing is pending approval.":"Property media updated");
    } catch(error) {toast.error(error.message);} finally {setBusy(false);}
  };
  return <section id="media" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 scroll-mt-24">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">Floor plans & tours</h2>{editable && <button onClick={()=>{setForm(Object.fromEntries(fields.map(([key])=>[key,property[key]||""])));setEditing(v=>!v);}} className="rounded-lg border px-3 py-2 text-sm font-medium">{editing?"Cancel":"Manage media"}</button>}</div>
    {visible.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{visible.map(([key,label])=><a key={key} href={safeMediaUrl(property[key])} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-semibold text-teal-800">{label} ↗<span className="block text-xs font-normal text-slate-500">Open external media</span></a>)}</div> : <p className="mt-2 text-sm text-slate-500">No media links added yet.</p>}
    {editing && <form onSubmit={submit} className="mt-4 space-y-3">{fields.map(([key,label])=><label key={key} className="block text-sm font-medium">{label}<input type="url" maxLength={2048} placeholder="https://..." value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"/></label>)}<p className="text-xs text-slate-500">Use public HTTPS links to your own property media. Leave blank to remove.</p><button disabled={busy} className="rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50">{busy?"Saving...":"Save media"}</button></form>}
  </section>;
}
