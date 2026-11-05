"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import * as React from "react";

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  // next-themes renders an inline script, and React 19 warns about scripts rendered on the client. A script
  // of a non-JavaScript type is skipped by that warning, so its own copy is made inert here and the real one
  // lives in the server layout (see THEME_INIT_SCRIPT), where React only hydrates it.
  return (
    <NextThemesProvider scriptProps={{ type: "application/json" }} {...props}>
      {children}
    </NextThemesProvider>
  );
}
