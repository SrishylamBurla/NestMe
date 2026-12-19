import nextPWA from "next-pwa";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

const pwaOptions = {
  dest: "public",
  cacheStartUrl: false,
  dynamicStartUrl: false,
  cacheOnFrontEndNav: false,
  cleanupOutdatedCaches: true,
  runtimeCaching: [
    { urlPattern: /\/api\//, handler: "NetworkOnly" },
    { urlPattern: /\/_next\/static\//, handler: "CacheFirst", options: { cacheName: "nestme-static-v2", expiration: { maxEntries: 100, maxAgeSeconds: 2592000 } } }
  ],
};

const nextConfig = {
  reactStrictMode: true,

  images: {
    domains: ["res.cloudinary.com"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
    ],
  },

  // 🔥 ADD THIS BLOCK
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

// Keep the custom development server and production build from sharing
// Webpack output. Preserve PWA for normal production builds; the explicit
// flag is for troubleshooting only.
export default function config(phase) {
  const isDevelopment = phase === PHASE_DEVELOPMENT_SERVER;
  const withPWA = nextPWA({
    ...pwaOptions,
    disable: isDevelopment || process.env.NESTME_DISABLE_PWA === "1",
  });

  return withPWA({
    ...nextConfig,
    distDir: isDevelopment ? ".next-dev" : ".next",
  });
}