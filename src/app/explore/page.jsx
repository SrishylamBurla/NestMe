"use client";
import dynamic from "next/dynamic";
const Explore = dynamic(() => import("@/components/search/ExploreMap"), {ssr:false,loading:()=> <div className="p-8 text-center">Loading property map…</div>});
export default function ExplorePage(){return <Explore/>;}
