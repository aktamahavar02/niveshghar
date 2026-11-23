import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Geist, Geist_Mono } from "next/font/google";

import "../index.css";
import { heroPreloadScript } from "@/components/landing/hero-photos";
import AppSidebar from "@/components/app-sidebar";
import MobileNav from "@/components/mobile-nav";
import Providers from "@/components/providers";
import { INDEXABLE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: Gujarat RERA project checks`, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "Gujarat RERA",
    "GujRERA",
    "RERA project check",
    "RERA registration number",
    "Ahmedabad property",
    "Surat property",
    "Vadodara property",
    "builder track record",
    "flat booking",
    "new projects Gujarat",
  ],
  category: "real estate",
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_IN",
    title: `${SITE_NAME}: Gujarat RERA project checks`,
    description: SITE_DESCRIPTION,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: `${SITE_NAME}: Gujarat RERA project checks`, description: SITE_DESCRIPTION },
  robots: INDEXABLE ? { index: true, follow: true } : { index: false, follow: false },
  // Long numbers such as RERA ids are not phone numbers.
  formatDetection: { telephone: false },
};

/** `cover` lets the bottom tab bar reach the screen edge and pad itself clear of the home indicator. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // The browser bar takes the page's background in each theme (--background in packages/ui globals.css).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

/**
 * Sets the theme class, and the collapsed sidebar's width (see app-sidebar.tsx), before first paint, matching next-themes' settings in providers.tsx (class attribute,
 * "theme" storage key, system default), so there is no flash of the wrong theme. Knowing the theme this early, it
 * also preloads the landing hero photo for that theme only (see components/landing/hero-photos.ts).
 */
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("theme")||"system";var d=t==="system"?matchMedia("(prefers-color-scheme: dark)").matches:t==="dark";var r=document.documentElement;r.classList.remove("light","dark");r.classList.add(d?"dark":"light");r.style.colorScheme=d?"dark":"light";if(localStorage.getItem("niveshghar:app-sidebar-collapsed")==="1")r.dataset.sidebar="collapsed";${heroPreloadScript()}}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <Providers>
          <a
            href="#content"
            className="sr-only z-50 bg-background p-3 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:ring-2 focus:ring-ring"
          >
            Skip to content
          </a>
          <div className="flex h-svh flex-col md:flex-row">
            <AppSidebar />
            <main id="content" className="min-h-0 min-w-0 flex-1 overflow-auto">
              {children}
            </main>
            <MobileNav />
          </div>
        </Providers>
        {/* Vercel Web Analytics: page views only, no cookies. Sends nothing in development. */}
        <Analytics />
      </body>
    </html>
  );
}
