import HomeClient from "./HomeClient";
import { seo, origin, jsonLd } from "@/lib/siteSeo";

export const metadata = seo("/");
export default function HomePage() {
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "NestMe",
    url: origin() + "/",
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(website) }}
      />
      <HomeClient />
    </>
  );
}
