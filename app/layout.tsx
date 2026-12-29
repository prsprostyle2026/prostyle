import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import Header from "./components/Header";
import Footer from "./components/Footer";
import PublicOnly from "./components/PublicOnly";
import VisitCounter from "./components/VisitCounter";
import WhatsAppButton from "./components/WhatsAppButton";
import { SITE_URL } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = { themeColor: "#0b0b0b" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Preview shown when a link is shared on WhatsApp, Facebook and the like.
  openGraph: {
    siteName: "Prostyle Sports Wear",
    type: "website",
    locale: "en_IN",
    images: [{ url: "/products/ps-cj.jpg", width: 1536, height: 1024, alt: "Custom cricket jersey by Prostyle Sports Wear" }],
  },
  twitter: { card: "summary_large_image" },
  title: "Prostyle Sports Wear",
  description:
    "Custom sublimation sportswear and school uniforms, designed, printed and stitched in-house in Bengaluru and supplied wholesale.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* PublicOnly reads the current path, which must sit inside Suspense with Cache Components. */}
        <Suspense fallback={null}>
          <PublicOnly>
            <Header />
          </PublicOnly>
        </Suspense>
        {children}
        <Suspense fallback={null}>
          <PublicOnly>
            <Footer />
            <WhatsAppButton />
            <VisitCounter />
          </PublicOnly>
        </Suspense>
      </body>
    </html>
  );
}
