import { redirect } from "next/navigation";
import { authIntentHref } from "@/lib/listingNavigation";

export default async function AuthPage({searchParams}) {
  const query = await searchParams;
  redirect(authIntentHref("/login", new URLSearchParams({next:query?.next || ""}).toString()));
}
