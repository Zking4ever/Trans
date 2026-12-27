import type { NextConfig } from "next";

/** `npm run dev` uses the backend on this computer, and the deployed site uses Render. */
const backendUrl =
  process.env.NODE_ENV === "production"
    ? "https://trans-2gr5.onrender.com"
    : "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
  // The API and its websocket share this site's address, so sign-in cookies and
  // share links work the same on localhost, behind a tunnel and in production.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backendUrl}/api/:path*` }];
  },
  // Without its own type, some phones save the app as a file they cannot open.
  async headers() {
    return [
      {
        source: "/download/Redeemed.apk",
        headers: [{ key: "Content-Type", value: "application/vnd.android.package-archive" }],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/join/:code",
        destination: "/session/listener?code=:code",
        permanent: false,
      },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
