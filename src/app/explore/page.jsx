import { seo } from "@/lib/siteSeo";
import { Suspense } from "react";
import UnifiedExplorer from "@/components/search/UnifiedExplorer";

export const dynamic = "force-dynamic";
export const metadata = seo("/explore");

export default function ExplorePage() {
  return <Suspense fallback={<main className="min-h-screen p-6 text-slate-600" role="status">Loading properties…</main>}><UnifiedExplorer /></Suspense>;
}
