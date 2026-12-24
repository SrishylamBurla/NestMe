"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import ListingImage from "@/components/ListingImage";
import { safeMediaUrl } from "@/lib/propertyDetails";

export default function PropertyGallery({ property }) {
  const photos = (property.images || []).map(i => safeMediaUrl(i?.url)).filter(Boolean);
  const [index, setIndex] = useState(0);
  const [opened, setOpened] = useState(false);
  const [zoom, setZoom] = useState(false);
  const dialog = useRef(null);
  const touch = useRef(null);
  const count = photos.length;
  const step = (n) => { if (count) setIndex(i => (i+n+count)%count); setZoom(false); };
  const open = (i) => { setOpened(true); setIndex(i); setZoom(false); dialog.current?.showModal(); };
  if (!count) return <div className="rounded-2xl bg-slate-100 h-64 grid place-items-center text-slate-500">No property photos available</div>;
  const image = (i, cls) => <ListingImage src={photos[i]} alt={`${property.title} — photo ${i+1}`} width={1280} height={800} sizes={i!==0?"(min-width: 1280px) 420px, 33vw":count===1?"(min-width: 1280px) 1248px, 100vw":"(max-width: 767px) 100vw, (min-width: 1280px) 830px, 66vw"} loading={i===0?"eager":"lazy"} className={cls} />;
  return <>
    <div className={`grid gap-2 overflow-hidden rounded-2xl ${count > 1 ? "md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" : ""}`}>
      <button onClick={() => open(0)} className="relative block h-[260px] sm:h-[360px] md:h-[400px] overflow-hidden bg-slate-100 text-left" aria-label="Open property photo gallery">
        {image(0,"h-full w-full object-cover")}
        <span className="absolute bottom-3 right-3 rounded-lg bg-black/75 px-3 py-2 text-sm font-semibold text-white">View all {count} photos</span>
      </button>
      {count > 1 && <div className="hidden md:grid grid-rows-2 gap-2 h-[400px] min-w-0">
        <button className={`overflow-hidden bg-slate-100 ${count === 2 ? "row-span-2" : ""}`} onClick={() => open(1)} aria-label="Open second photo">{image(1,"h-full w-full object-cover")}</button>
        {count > 2 && <button className="relative overflow-hidden bg-slate-100" onClick={() => open(2)} aria-label="Open third photo">{image(2,"h-full w-full object-cover")}{count > 3 && <span className="absolute bottom-3 right-3 rounded-lg bg-black/75 px-3 py-2 text-white">+{count-3} more</span>}</button>}
      </div>}
    </div>
    <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
      {photos.map((url,i) => <button key={i} className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200" onClick={() => open(i)} aria-label={`Open photo ${i+1}`}><ListingImage src={url} alt="" width={80} height={56} loading="lazy" className="h-full w-full object-cover"/></button>)}
    </div>
    <dialog ref={dialog} onClose={() => {setOpened(false);setZoom(false);}} onKeyDown={e => {if(e.key==="ArrowLeft")step(-1);if(e.key==="ArrowRight")step(1);}} className="fixed inset-0 m-auto h-[100dvh] max-h-none w-screen max-w-none bg-slate-950 p-3 text-white backdrop:bg-black">
      <div className="flex h-full min-h-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><span>{index+1} / {count}</span><button onClick={() => setZoom(v=>!v)} className="rounded-lg border px-3 py-2">{zoom?"Zoom out":"Zoom in"}</button><button autoFocus onClick={() => dialog.current?.close()} className="rounded-lg border px-3 py-2">Close ×</button></div>
        <div className="flex min-h-0 flex-1 items-center gap-2">
          <button disabled={count<2} onClick={() => step(-1)} className="shrink-0 rounded-lg border p-2" aria-label="Previous photo">‹</button>
          <div className="h-full min-w-0 flex-1 overflow-auto" onTouchStart={e => {touch.current=e.touches[0].clientX;}} onTouchEnd={e => {if (!zoom && touch.current!==null) {const d=e.changedTouches[0].clientX-touch.current;if(Math.abs(d)>50)step(d>0?-1:1);}touch.current=null;}}>
            {opened && <Image src={photos[index]} alt={`${property.title} — photo ${index+1}`} width={1600} height={1000} unoptimized className={zoom?"h-auto min-h-full max-w-none w-[180%] object-contain":"h-full w-full object-contain"}/>}
          </div>
          <button disabled={count<2} onClick={() => step(1)} className="shrink-0 rounded-lg border p-2" aria-label="Next photo">›</button>
        </div>
      </div>
    </dialog>
  </>;
}
