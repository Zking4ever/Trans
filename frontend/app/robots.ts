import type { MetadataRoute } from "next";

const siteUrl = "https://redeemed.pro.et";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/"],
        disallow: ["/api/", "/admin", "/home", "/auth", "/session/"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
