import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import "../index.css";
import AppSidebar from "@/components/app-sidebar";
import MobileNav from "@/components/mobile-nav";
import Providers from "@/components/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "niveshghar",
  description: "niveshghar",
};

/** `cover` lets the bottom tab bar reach the screen edge and pad itself clear of the home indicator. */
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

/**
 * Sets the theme class, and the collapsed sidebar's width (see app-sidebar.tsx), before first paint, matching next-themes' settings in providers.tsx (class attribute,
 * "theme" storage key, system default), so there is no flash of the wrong theme.
 */
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("theme")||"system";var d=t==="system"?matchMedia("(prefers-color-scheme: dark)").matches:t==="dark";var r=document.documentElement;r.classList.remove("light","dark");r.classList.add(d?"dark":"light");r.style.colorScheme=d?"dark":"light";if(localStorage.getItem("niveshghar:app-sidebar-collapsed")==="1")r.dataset.sidebar="collapsed"}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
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
      </body>
    </html>
  );
}
