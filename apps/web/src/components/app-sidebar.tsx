"use client";
import { Badge } from "@niveshghar/ui/components/badge";
import { Button } from "@niveshghar/ui/components/button";
import { cn } from "@niveshghar/ui/lib/utils";
import {
  BellIcon,
  BookmarkIcon,
  Building2Icon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  GitCompareIcon,
  HomeIcon,
  MapIcon,
  ScaleIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { ModeToggle } from "./mode-toggle";
import UserMenu from "./user-menu";

const STORAGE_KEY = "niveshghar:app-sidebar-collapsed";

export const NAV = [
  { href: "/", label: "Home", icon: HomeIcon },
  { href: "/map", label: "Map", icon: MapIcon },
  { href: "/saved", label: "Saved", icon: BookmarkIcon },
  { href: "/compare", label: "Compare", icon: GitCompareIcon },
] as const;

export const isNavActive = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" || pathname.startsWith("/projects") : pathname.startsWith(href);

/** From the README roadmap. Shown disabled until they exist. */
const COMING_SOON = [
  { label: "Developers", icon: Building2Icon },
  { label: "Legal cases", icon: ScaleIcon },
  { label: "Alerts", icon: BellIcon },
];

export default function AppSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  // Read after mount: the server cannot know this, and reading it during render would break hydration.
  useEffect(() => {
    setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  };

  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <aside
      className={cn(
        "hidden h-full shrink-0 flex-col gap-2 border-r bg-background p-2 transition-[width] duration-150 md:flex",
        collapsed ? "w-14" : "w-48",
      )}
    >
      <div className={cn("flex items-center", collapsed ? "justify-center" : "justify-between pl-2")}>
        {!collapsed && (
          <Link href="/" className="truncate text-sm font-semibold">
            NiveshGhar
          </Link>
        )}
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={toggleLabel}
          aria-expanded={!collapsed}
          title={toggleLabel}
          onClick={toggle}
        >
          {collapsed ? <ChevronsRightIcon /> : <ChevronsLeftIcon />}
        </Button>
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isNavActive(href, pathname);
          return (
            <Button
              key={href}
              variant={active ? "secondary" : "ghost"}
              size={collapsed ? "icon-lg" : "lg"}
              className={collapsed ? "self-center" : "justify-start"}
              title={collapsed ? label : undefined}
              nativeButton={false}
              render={<Link href={href} aria-current={active ? "page" : undefined} aria-label={label} />}
            >
              <Icon data-icon={collapsed ? undefined : "inline-start"} />
              {!collapsed && label}
            </Button>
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
