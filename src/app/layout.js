import "./inter.css";
import "./globals.css";
import "./material-symbols.css";
import { Providers } from "./Providers";
import { Toaster } from "react-hot-toast";

import AuthProvider from "@/components/AuthProvider";
import BottomNav from "@/components/BottomNav";
import { SocketProvider } from "@/context/SocketProvider";
import Script from "next/script";



export const metadata = {
  title: "NestMe",
  description: "Find your perfect home",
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
        <link rel="preload" href="/fonts/inter-5.3.2/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="afterInteractive"
        />
      </head>

      <body
        className="bg-slate-50 text-slate-900"
      >
        <Providers>
          <SocketProvider>
            <AuthProvider>
              {children}
              <BottomNav />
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
