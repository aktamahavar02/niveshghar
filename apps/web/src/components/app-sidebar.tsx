"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button, buttonVariants } from "@niveshghar/ui/components/button";
import { cn } from "@niveshghar/ui/lib/utils";
import {
  BellIcon,
  BookmarkIcon,
  Building2Icon,
  CalculatorIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  GitCompareIcon,
  MapIcon,
  ScaleIcon,
  SearchIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Logo } from "./logo";
import { ModeToggle } from "./mode-toggle";
import { useCompareList } from "./properties/compare-list";
import UserMenu from "./user-menu";

const STORAGE_KEY = "niveshghar:app-sidebar-collapsed";

export const NAV = [
  { href: "/search", label: "Search", icon: SearchIcon },
  { href: "/map", label: "Map", icon: MapIcon },
  { href: "/saved", label: "Saved", icon: BookmarkIcon },
  { href: "/compare", label: "Compare", icon: GitCompareIcon },
] as const;

/** Sidebar only: the phone's tab bar has room for five, so these sit in its Account menu instead. */
export const MORE_NAV = [
  { href: "/developers", label: "Developers", icon: Building2Icon },
  { href: "/calculator", label: "Cost calculator", icon: CalculatorIcon },
] as const;

export const isNavActive = (href: string, pathname: string) =>
  href === "/search" ? pathname.startsWith("/search") || pathname.startsWith("/projects") : pathname.startsWith(href);

/** The landing page has its own top bar, so the app's sidebar and tab bar stay off it. */
export const isLanding = (pathname: string) => pathname === "/";

/** From the README roadmap. Shown disabled until they exist. */
const COMING_SOON = [
  { label: "Legal cases", icon: ScaleIcon },
  { label: "Alerts", icon: BellIcon },
];

export default function AppSidebar() {
  const pathname = usePathname();
  const comparing = useCompareList().length;
  // null until mounted: the server cannot know this, and reading it during render would break hydration.
  // Until then the width comes from `data-sidebar` on <html>, set before first paint in app/layout.tsx.
  const [stored, setCollapsed] = useState<boolean | null>(null);
  const collapsed = stored ?? false;

  useEffect(() => {
    setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    document.documentElement.dataset.sidebar = next ? "collapsed" : "expanded";
  };

  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

  if (isLanding(pathname)) return null;

  return (
    <aside
      className={cn(
        "hidden h-full shrink-0 flex-col gap-2 border-r bg-background p-2 md:flex",
        stored === null
          ? "w-48 overflow-hidden in-data-[sidebar=collapsed]:w-14"
          : cn("transition-[width] duration-150", collapsed ? "w-14" : "w-48"),
      )}
    >
      {/* 4px down and 32px tall, so it lines up with the 32px search box beside it, 12px from the top (property-sidebar.tsx). */}
      <div className={cn("mt-1 flex items-center", collapsed ? "justify-center" : "justify-between pl-2")}>
        {!collapsed && (
          <Link href="/" className="truncate text-sm" aria-label="NiveshGhar home">
            <Logo className="[&_svg]:size-5" />
          </Link>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label={toggleLabel}
          aria-expanded={!collapsed}
          title={toggleLabel}
          onClick={toggle}
        >
          {collapsed ? <ChevronsRightIcon /> : <ChevronsLeftIcon />}
        </Button>
      </div>

      <nav aria-label="App" className="flex min-h-0 flex-1 flex-col gap-1">
        {[...NAV, ...MORE_NAV].map(({ href, label, icon: Icon }) => {
          const active = isNavActive(href, pathname);
          return (
            // A plain link styled as a button, so screen readers announce it as a link.
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              aria-label={collapsed ? label : undefined}
              title={collapsed ? label : undefined}
              className={buttonVariants({
                variant: active ? "secondary" : "ghost",
                size: collapsed ? "icon-lg" : "lg",
                className: collapsed ? "self-center" : "justify-start",
              })}
            >
              <Icon data-icon={collapsed ? undefined : "inline-start"} />
              {!collapsed && label}
              {!collapsed && href === "/compare" && comparing > 0 && (
                <Badge variant="secondary" className="ml-auto">
                  {comparing}
                  <span className="sr-only"> projects to compare</span>
                </Badge>
              )}
            </Link>
          );
        })}

        {COMING_SOON.map(({ label, icon: Icon }) => (
          <Button
            key={label}
            variant="ghost"
            size={collapsed ? "icon-lg" : "lg"}
            className={collapsed ? "self-center" : "justify-start"}
            disabled
            aria-label={`${label}, coming soon`}
            title={collapsed ? `${label} (coming soon)` : undefined}
          >
            <Icon data-icon={collapsed ? undefined : "inline-start"} />
            {!collapsed && (
              <>
                <span className="truncate">{label}</span>
                <Badge variant="secondary" className="ml-auto">
                  Soon
                </Badge>
              </>
            )}
          </Button>
        ))}
      </nav>

      <div className="flex flex-col gap-1">
        <ModeToggle collapsed={collapsed} />
        <UserMenu collapsed={collapsed} />
      </div>
    </aside>
  );
}
