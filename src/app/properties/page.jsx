import { redirect } from "next/navigation";
import { aliasExploreHref } from "@/lib/unifiedExplore";

export const dynamic = "force-dynamic";

export default async function PropertySearchAlias({ searchParams }) {
  redirect(aliasExploreHref(await searchParams));
}
