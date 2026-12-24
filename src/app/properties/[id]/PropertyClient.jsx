"use client";
import { ListingTrust } from "@/components/ListingQuality";
import { useState, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { skipToken } from "@reduxjs/toolkit/query";
import toast from "react-hot-toast";
import { useGetPropertyByIdQuery, useGetSimilarPropertiesQuery, useGetReviewsQuery, useAddReviewMutation } from "@/store/services/PropertiesApi";
import { useToggleSavePropertyMutation } from "@/store/services/savedApi";
import { useAuth } from "@/hooks/useAuth";
import PropertyGallery from "@/components/details/PropertyGallery";
import MortgageCalculator from "@/components/details/MortgageCalculator";
import PropertyMedia from "@/components/details/PropertyMedia";
import VisitRequest from "@/components/details/VisitRequest";
import CompareButton from "@/components/discovery/CompareButton";
import PropertyAmenities from "@/components/PropertyAmenities";
import PropertyLocation from "@/components/PropertyLocation";
import PropertyAgent from "@/components/PropertyAgent";
import SimilarProperties from "@/components/SimilarProperties";
import { canEditMedia, ratingSummary } from "@/lib/propertyDetails";
import { isValidLocation, parsePriceLabel } from "@/lib/propertyValidation";

const card="w-full min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 scroll-mt-24";
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
const text=value=>String(value||"").replaceAll("_"," ");
const icon=(name)=><span aria-hidden="true" className="material-symbols-outlined text-[20px] text-teal-800">{name}</span>;

export default function PropertyDetailsPage({preview}){
  const {id}=useParams();
  const {user}=useAuth();
  const {data:property,isLoading,isError,refetch}=useGetPropertyByIdQuery(id||skipToken);
  const {data:similar}=useGetSimilarPropertiesQuery(property?{city:property.city,exclude:property._id}:skipToken);
  const {data:reviewData,refetch:refreshReviews}=useGetReviewsQuery(property?property._id:skipToken);
  const [toggleSaved,{isLoading:saving}]=useToggleSavePropertyMutation();
  const [addReview,{isLoading:reviewing}]=useAddReviewMutation();
  const [rating,setRating]=useState(5);
  const [comment,setComment]=useState("");
  const dialog=useRef(null);
  const reviews=reviewData?.reviews||[];
  const summary=ratingSummary(reviews);
  const alreadyReviewed=!!user && reviews.some(r=>String(r.user?._id||"")===String(user._id));
  const owner=!!user && String(property?.owner?._id||property?.owner||"")===String(user._id);
  const favorite=async()=>{if(!user)return toast.error("Please sign in to save properties");try{await toggleSaved(property._id).unwrap();}catch{toast.error("Unable to update saved property");}};
  const share=async()=>{const url=`${window.location.origin}/properties/${property._id}`;try{if(navigator.share)await navigator.share({title:property.title,url});else{await navigator.clipboard.writeText(url);toast.success("Link copied");}}catch(e){if(e.name!=="AbortError")toast.error("Unable to share this property");}};
  const submitReview=async e=>{e.preventDefault();try{await addReview({id:property._id,body:{rating,comment:comment.trim()}}).unwrap();await refreshReviews();dialog.current?.close();setComment("");setRating(5);toast.success("Review added");}catch(err){toast.error(err?.data?.message||"Unable to submit review");}};
  if(isLoading&&preview)return <main className="mx-auto max-w-5xl p-6">
    <Link href="/explore" className="text-sm text-teal-800">Explore properties</Link>
    <h1 className="mt-5 text-2xl font-bold text-slate-900">{preview.heading}</h1>
    <p className="mt-3 leading-7 text-slate-700">{preview.description}</p>
    <p role="status" className="mt-4 text-sm text-slate-500">Loading details…</p>
  </main>;
  if(isLoading)return <div className="min-h-screen bg-slate-50 p-5"><div className="mx-auto max-w-7xl animate-pulse space-y-4"><div className="h-12 w-1/2 rounded-xl bg-slate-200"/><div className="h-80 rounded-2xl bg-slate-200"/><div className="h-32 rounded-2xl bg-slate-200"/></div></div>;
  if(isError||!property)return <main className="grid min-h-[65vh] place-items-center p-5"><div className="text-center"><h1 className="text-xl font-bold">Unable to load property</h1><button onClick={refetch} className="mt-3 rounded-lg border px-4 py-2">Try again</button><Link href="/explore" className="ml-3 text-teal-700">Explore properties</Link></div></main>;
  const price=Number(property.priceValue);
  const parsed=parsePriceLabel(property.priceLabel);
  const priceConsistent=Number.isFinite(price)&&price>0&&(parsed===null||Math.abs(parsed-price)<0.01);
  const isSale=property.listingType==="sale";
  const mediaEditable=canEditMedia(property,user);
  const available=property.listingStatus==="available"&&property.approvalStatus==="approved";
  const locationValid=isValidLocation(property.location);
  const address=[property.address,property.city,property.state].filter(Boolean).join(", ");
  const priceDisplay=property.priceLabel?`₹ ${String(property.priceLabel).replace(/^₹\s*/,"")}`:priceConsistent?money(price):"Price on request";
  const similarItems=(similar?.properties||[]).filter(p=>p._id!==property._id);
  return <div className="min-h-screen w-full min-w-0 bg-slate-50 text-slate-900">
    <main className="mx-auto w-full min-w-0 max-w-7xl space-y-5 px-3 py-4 pb-36 sm:px-6 lg:py-6 lg:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/explore" className="text-sm font-semibold text-teal-800">← Explore properties</Link>
        <div className="flex flex-wrap items-center gap-2"><CompareButton id={property._id}/><button disabled={saving} aria-pressed={!!property.isSaved} onClick={favorite} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium">{property.isSaved?"♥ Saved":"♡ Save"}</button><button onClick={share} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium">Share ↗</button></div>
      </div>
      <PropertyGallery key={property._id} property={property}/>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <section id="overview" className={card}>
            <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-2 text-xs font-medium"><span className="rounded-full bg-teal-50 px-3 py-1 text-teal-800">{isSale?"For sale":property.listingType==="rent"?"For rent":"For lease"}</span><span className="rounded-full bg-slate-100 px-3 py-1 capitalize">{text(property.listingStatus)||"Status unknown"}</span></div>
              <h1 className="mt-3 break-words text-2xl leading-tight font-bold sm:text-4xl">{property.title}</h1><p className="mt-1 break-words text-sm text-slate-500">{address}</p>
            </div><div className="min-w-0 max-w-full"><p className="text-xs text-slate-500">Listing price</p><p className="break-words text-2xl font-bold text-slate-900 sm:text-3xl">{priceDisplay}</p>{!priceConsistent&&<p className="text-xs text-amber-700">Confirm pricing with listing owner.</p>}</div></div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{[["bed","Bedrooms",property.beds??"—"],["bathtub","Bathrooms",property.baths??"—"],["square_foot","Area",property.areaSqFt?`${property.areaSqFt} sqft`:"—"],["apartment","Type",text(property.propertyType)||"—"]].map(([symbol,label,value])=><div key={label} className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-3">{icon(symbol)}<p className="mt-1 break-words text-base font-semibold capitalize">{value}</p><p className="text-xs text-slate-500">{label}</p></div>)}</div>
            <ListingTrust key={property._id+String(user?._id)} property={property} user={user} owner={owner}/>
            <nav aria-label="Property sections" className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">{[["description","About"],["location","Location"],["reviews","Reviews"],...(isSale&&priceConsistent?[["finance","Loan estimate"]]:[]),...(mediaEditable||property.floorPlanUrl||property.videoTourUrl||property.virtualTourUrl?[["media","Tours"]]:[])].map(([key,label])=><a key={key} href={`#${key}`} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold">{label}</a>)}</nav>
          </section>
          <section id="description" className={card}><h2 className="text-xl font-bold">About this property</h2><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-600">{property.description||"No description provided."}</p><dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-sm">{[["Furnishing",({none:"Unfurnished",semi:"Semi-furnished",full:"Fully furnished"})[property.furnishing]||"Not specified"],["Facing",property.facing||"Not specified"],["Price per sqft",property.pricePerSqFt?`₹ ${property.pricePerSqFt}`:"Not specified"],["Listing type",text(property.listingType)]].map(([label,value])=><div key={label} className="min-w-0"><dt className="text-slate-500">{label}</dt><dd className="break-words font-semibold capitalize">{value}</dd></div>)}</dl></section>
          {!!property.amenities?.length&&<section className={card}><PropertyAmenities amenities={property.amenities}/></section>}
          <PropertyMedia key={property._id} property={property} editable={mediaEditable} onSaved={refetch}/>
          <section id="location" className={card}><PropertyLocation location={property.location}/>{locationValid&&<div className="mt-3"><h3 className="font-semibold">Explore nearby</h3><Link href={`/locality-insights?${new URLSearchParams({city:property.city||"",state:property.state||"",locality:property.address||"",listingType:property.listingType||"sale",propertyType:property.propertyType||"all"})}`} className="text-sm font-semibold text-teal-800">Explore this locality →</Link><p className="mt-1 text-xs text-slate-500">Open Google Maps to look up nearby services. Distances and availability are not verified by NestMe.</p><div className="mt-2 flex flex-wrap gap-2">{["Schools","Hospitals","Metro stations","Supermarkets","Parks"].map(label=><a key={label} href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(label+" near "+property.location.lat+","+property.location.lng)}`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-teal-800">{label} ↗</a>)}</div><a href={`https://www.google.com/maps/dir/?api=1&destination=${property.location.lat},${property.location.lng}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-teal-800">Get directions ↗</a></div>}</section>
          {isSale&&priceConsistent&&<MortgageCalculator price={price}/>}
          <section id="reviews" className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">Reviews & ratings</h2><button disabled={alreadyReviewed||owner} onClick={()=>user?dialog.current?.showModal():toast.error("Please sign in to review")} className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white disabled:opacity-50">{owner?"Your listing":alreadyReviewed?"Already reviewed":"Write review"}</button></div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2"><div><p className="text-3xl font-bold">{summary.count?summary.average.toFixed(1):"—"}</p><p className="text-sm text-slate-500">{summary.count} ratings</p></div><div className="space-y-2">{summary.bars.map(b=><div key={b.star} className="flex items-center gap-2 text-xs"><span>{b.star} ★</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-400" style={{width:`${b.percent}%`}}/></div><span className="w-5 text-right">{b.count}</span></div>)}</div></div>
            <div className="mt-4 divide-y divide-slate-100">{reviews.map(r=><article key={r._id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="break-words font-semibold">{r.user?.name||"NestMe user"}</p><span className="text-sm text-amber-600">{r.rating} / 5 ★</span></div><p className="text-xs text-slate-500">{r.createdAt?new Date(r.createdAt).toLocaleDateString("en-IN"):""}</p><p className="mt-2 break-words text-sm text-slate-600">{r.comment}</p></article>)}{!reviews.length&&<p className="py-3 text-sm text-slate-500">No reviews yet.</p>}</div>
          </section>
          {similarItems.length>0&&<section className={`${card} overflow-hidden`}><SimilarProperties properties={similarItems}/></section>}
        </div>
        <aside id="contact" className="min-w-0 scroll-mt-24 lg:sticky lg:top-4"><div className={`${card} space-y-4`}>{available?<><PropertyAgent property={property}/>{!owner&&<VisitRequest key={property._id} property={property} user={user}/>}</>:<p className="text-sm text-slate-500">This listing is not currently available for enquiries.</p>}</div></aside>
      </div>
    </main>
    {available&&<div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden"><p className="min-w-0 truncate font-bold">{priceDisplay}</p><a href="#contact" className="shrink-0 rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white">Contact / Visit</a></div>}
    <dialog ref={dialog} className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-2xl bg-white p-5 text-slate-900 backdrop:bg-black/50"><form onSubmit={submitReview} className="space-y-4"><div className="flex justify-between"><h2 className="text-xl font-bold">Write a review</h2><button type="button" onClick={()=>dialog.current?.close()} aria-label="Close">×</button></div><div className="flex gap-2">{[1,2,3,4,5].map(n=><button type="button" key={n} aria-label={`${n} stars`} aria-pressed={rating===n} onClick={()=>setRating(n)} className={`text-3xl ${rating>=n?"text-amber-400":"text-slate-300"}`}>★</button>)}</div><label className="block text-sm">Your experience<textarea required maxLength={1000} rows={4} value={comment} onChange={e=>setComment(e.target.value)} className="mt-1 w-full rounded-lg border p-3"/></label><button disabled={reviewing||!comment.trim()} className="w-full rounded-lg bg-teal-700 p-3 font-semibold text-white disabled:opacity-50">{reviewing?"Submitting…":"Submit review"}</button></form></dialog>
  </div>;
}
