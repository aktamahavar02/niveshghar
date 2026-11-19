"use client";
// Client-only: the user menu reads the session and the current path.
import { buttonVariants } from "@niveshghar/ui/components/button";
import { cn } from "@niveshghar/ui/lib/utils";
import type { Route } from "next";
import Link from "next/link";

import { Logo } from "@/components/logo";
import { ModeToggle } from "@/components/mode-toggle";
import UserMenu from "@/components/user-menu";

const NAV: { href: Route; label: string; wide?: boolean }[] = [
  { href: "/search", label: "Search" },
  { href: "/map", label: "Map" },
  { href: "/developers", label: "Developers", wide: true },
  { href: "/compare", label: "Compare", wide: true },
];

/** The landing page's own bar: the app's sidebar and tab bar are hidden here. */
export default function TopBar() {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-1 px-5 md:px-10">
        <Link href="/" className="mr-auto flex items-center self-stretch text-base" aria-label="NiveshGhar home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex items-center">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn(buttonVariants({ variant: "ghost" }), "max-md:h-10", n.wide && "max-md:hidden")}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <ModeToggle collapsed />
        <UserMenu collapsed />
      </div>
    </header>
  );
}

