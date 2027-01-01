import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { DocumentLanguage } from "@/components/DocumentLanguage";
import "./globals.css";

export const metadata: Metadata = {
  title: "Redeemed — Real-Time Speech & Translation",
  description:
    "Host or join live speaking sessions with instant speech recognition and multi-language translation right in your browser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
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
