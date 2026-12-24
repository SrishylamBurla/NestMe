import { seo } from "@/lib/siteSeo";
export const metadata = seo("/about");
export default function PublicLayout({ children }) { return children; }
