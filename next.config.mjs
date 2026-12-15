import nextPWA from "next-pwa";

const withPWA = nextPWA({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  cacheStartUrl: false,
  dynamicStartUrl: false,
  cacheOnFrontEndNav: false,
  cleanupOutdatedCaches: true,
  runtimeCaching: [
    { urlPattern: /\/api\//, handler: "NetworkOnly" },
    { urlPattern: /\/_next\/static\//, handler: "CacheFirst", options: { cacheName: "nestme-static-v2", expiration: { maxEntries: 100, maxAgeSeconds: 2592000 } } }
  ],
});

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader:false,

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
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
      {source:"/api/:path*",headers:[{key:"X-Robots-Tag",value:"noindex, nofollow"},{key:"Cache-Control",value:"private, no-store"}]},
      {source:"/:section(admin|agent|agents|users|me|my-properties|my-leads|my-enquiries|saved|saved-searches|shortlists|site-visits|checkout|payment-success|support|auth|login|register|reset-password|forgot-password|add-property)/:path*",headers:[{key:"X-Robots-Tag",value:"noindex, nofollow"}]},
    ];
  },
};

export default withPWA(nextConfig);
