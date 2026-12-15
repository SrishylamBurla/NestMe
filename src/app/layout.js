import "./globals.css";
import {siteUrl,safeJsonLd} from "@/lib/seo";
import { Providers } from "./Providers";
import { Toaster } from "react-hot-toast";

import AuthProvider from "@/components/AuthProvider";
import { SocketProvider } from "@/context/SocketProvider";
import Script from "next/script";



export const metadata = {
  metadataBase:new URL(siteUrl()),
  title:{default:"NestMe | Find your next property",template:"%s | NestMe"},
  description:"Explore homes, plots and commercial property for sale, rent and lease. Compare listings, search on the map and arrange property visits with NestMe.",
  openGraph:{type:"website",siteName:"NestMe",locale:"en_IN",title:"NestMe | Find your next property",description:"Find, compare and shortlist properties across India."},
  manifest: "/manifest.json",
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.png",
    apple: "/icons/icon-192.png",
  },
};

export const viewport = {
  themeColor: "#14283e",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1"
          rel="stylesheet"
        />

        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="afterInteractive"
        />
      </head>

      <body
        className="bg-slate-50 text-slate-900 antialiased"
      >
        <script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd({"@context":"https://schema.org","@type":"Organization",name:"NestMe",url:siteUrl(),logo:`${siteUrl()}/icons/icon-192.png`})}} />
        <Providers>
          <SocketProvider>
            <AuthProvider>
              {children}
            </AuthProvider>

            <Toaster
              position="top-right"
              reverseOrder={false}
              gutter={8}
              toastOptions={{
                duration: 4000,
                style: {
                  borderRadius: "16px",
                  padding: "14px 18px",
                  fontWeight: "500",
                },
                success: {
                  iconTheme: {
                    primary: "#16a34a",
                    secondary: "#fff",
                  },
                },
                error: {
                  iconTheme: {
                    primary: "#dc2626",
                    secondary: "#fff",
                  },
                },
              }}
            />
          </SocketProvider>
        </Providers>
      </body>
    </html>
  );
}
