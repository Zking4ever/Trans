import type { NextConfig } from "next";

const backendUrl =  "https://trans-2gr5.onrender.com";
// const backendUrl =  "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
  // The API and its websocket share this site's address, so sign-in cookies and
  // share links work the same on localhost, behind a tunnel and in production.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backendUrl}/api/:path*` }];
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
