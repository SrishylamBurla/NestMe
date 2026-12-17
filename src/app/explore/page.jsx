import { Suspense } from "react";
import UnifiedExplorer from "@/components/search/UnifiedExplorer";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Explore properties | NestMe",
  description: "Find homes, plots and commercial spaces in one property explorer.",
};

export default function ExplorePage() {
  return <Suspense fallback={<main className="min-h-screen p-6 text-slate-600" role="status">Loading properties…</main>}><UnifiedExplorer /></Suspense>;
}
