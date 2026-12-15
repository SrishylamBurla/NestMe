"use client";
import { useRef, useState } from "react";
import { api } from "@/components/discovery/DiscoveryUI";
import Link from "next/link";
import toast from "react-hot-toast";

export default function VisitRequest({ property, user }) {
  const dialog=useRef(null);
  const [isLoading,setLoading]=useState(false);
  const [date,setDate]=useState("");
  const [time,setTime]=useState("");
  const [phone,setPhone]=useState("");
  const [note,setNote]=useState("");
  const submit=async e=>{
    e.preventDefault();
    if (!user) return toast.error("Please sign in to request a visit");
    const slot=new Date(`${date}T${time}:00+05:30`);
    if (!date||!time||!Number.isFinite(slot.getTime())||slot<=new Date()) return toast.error("Choose a future date and time (IST)");
    if (!/^[+\d][\d\s-]{7,17}$/.test(phone.trim())) return toast.error("Enter a valid contact number");
    setLoading(true);
    try {
      await api("/api/site-visits","POST",{propertyId:property._id,phone:phone.trim(),startsAt:`${date}T${time}:00+05:30`,note:note.trim()});
      dialog.current?.close();setDate("");setTime("");setNote("");toast.success("Visit request sent. Await agent or owner confirmation.");
    } catch(err){toast.error(err.message||"Unable to send visit request");} finally {setLoading(false);}
  };
  if(property.listingStatus!=="available"||property.approvalStatus!=="approved")return null;
  return <>
    <button onClick={()=>{if(!user){toast.error("Please sign in to request a visit");return;}setPhone(user.phone||"");dialog.current?.showModal();}} className="w-full rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800">Request a site visit</button>
    <Link href="/site-visits" className="block text-sm font-semibold text-teal-700">Manage my visits →</Link>
    <dialog ref={dialog} className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-2xl bg-white p-5 text-slate-900 shadow-xl backdrop:bg-black/50">
      <form onSubmit={submit} className="space-y-3"><div className="flex justify-between gap-2"><h2 className="text-xl font-bold">Request a site visit</h2><button type="button" onClick={()=>dialog.current?.close()} aria-label="Close">×</button></div>
        <p className="text-sm text-slate-500">Choose a preferred date and time in India (IST). Select a 30-minute slot. The listing host must confirm your request.</p>
        <label className="block text-sm font-medium">Preferred date<input required type="date" value={date} onChange={e=>setDate(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label>
        <label className="block text-sm font-medium">Preferred time (IST)<input required type="time" step="1800" value={time} onChange={e=>setTime(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label>
        <label className="block text-sm font-medium">Contact number<input required type="tel" maxLength={18} value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label>
        <label className="block text-sm font-medium">Additional note<textarea maxLength={500} value={note} onChange={e=>setNote(e.target.value)} className="mt-1 w-full rounded-lg border p-2" rows={3}/></label>
        <button disabled={isLoading} className="w-full rounded-lg bg-teal-700 px-3 py-3 font-semibold text-white disabled:opacity-50">{isLoading?"Sending…":"Send visit request"}</button>
      </form>
    </dialog>
  </>;
}
