import "./inter.css";
import "./globals.css";
import "./material-symbols.css";
import { Providers } from "./Providers";





export const metadata = {
  title: "NestMe",
  robots: { index: false, follow: false },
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

      </head>

      <body
        className="bg-slate-50 text-slate-900"
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
