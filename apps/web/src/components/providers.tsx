"use client";

import { Toaster } from "@niveshghar/ui/components/sonner";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

import { useTrackInAppNavigation } from "@/lib/back";
import { queryClient } from "@/utils/trpc";

import { ThemeProvider } from "./theme-provider";

export default function Providers({ children }: { children: React.ReactNode }) {
  useTrackInAppNavigation();
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        {children}
        <ReactQueryDevtools />
      </QueryClientProvider>
      <Toaster richColors mobileOffset={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }} />
    </ThemeProvider>
  );
}
