import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { DocumentLanguage } from "@/components/DocumentLanguage";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Redeemed — Real-Time Speech & Translation",
  description:
    "Host or join live speaking sessions with instant speech recognition and multi-language translation right in your browser.",
  keywords: [
    "real-time speech translation",
    "live captions",
    "speech recognition",
    "multi-language translation",
    "Amharic translation",
    "Afaan Oromo translation",
    "Redeemed",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Redeemed",
    title: "Redeemed — Real-Time Speech & Translation",
    description:
      "Host or join live speaking sessions with instant speech recognition and multi-language translation right in your browser.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Redeemed — Real-Time Speech & Translation",
    description:
      "Host or join live speaking sessions with instant speech recognition and multi-language translation right in your browser.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Redeemed",
  url: siteUrl,
  applicationCategory: "CommunicationApplication",
  operatingSystem: "Web",
  description:
    "Host or join live speaking sessions with instant speech recognition and multi-language translation right in your browser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Red+Hat+Text:wght@500;600&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Radio+Canada+Big:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;600&family=Noto+Sans+Ethiopic:wght@400;500;600;700&family=Outfit:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Fira+Code:wght@500&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-surface text-on-surface font-body antialiased flex flex-col">
        <DocumentLanguage />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
