"use client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@niveshghar/ui/components/dropdown-menu";
import { cn } from "@niveshghar/ui/lib/utils";
import { UserCircleIcon } from "@phosphor-icons/react";
import { CircleUserIcon, LogInIcon, LogOutIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";

import { authClient } from "@/lib/auth-client";
import { loginHref } from "@/lib/login-redirect";

import { isLanding, isNavActive, MORE_NAV, NAV, navWeight } from "./app-sidebar";
import { useCompareList } from "./properties/compare-list";
import UserAvatar from "./user-avatar";
import { useSignOut } from "./user-menu";

const TAB =
  "flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium outline-none focus-visible:bg-muted [&_svg]:size-5";
const tone = (active: boolean) => (active ? "text-primary" : "text-muted-foreground");

/** The phone's stand-in for the sidebar. Theme and account share a tab, since a tab bar has room for five. */
export default function MobileNav() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { data: session } = authClient.useSession();
  const signOut = useSignOut();
  const user = session?.user;
  const comparing = useCompareList().length;
  const accountActive =
    pathname.startsWith("/profile") || pathname.startsWith("/login") || MORE_NAV.some((n) => pathname.startsWith(n.href));

  if (isLanding(pathname)) return null;

  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isNavActive(href, pathname);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn(TAB, tone(active))}>
            <span className="relative">
              <Icon aria-hidden weight={navWeight(active)} />
              {href === "/compare" && comparing > 0 && (
                <span className="absolute -top-1.5 -right-2.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] leading-none text-primary-foreground">
                  {comparing}
                  <span className="sr-only"> projects to compare</span>
                </span>
              )}
            </span>
            {label}
          </Link>
        );
      })}

      <DropdownMenu>
        <DropdownMenuTrigger className={cn(TAB, tone(accountActive))}>
          {user ? <UserAvatar name={user.name} image={user.image} className="size-5 rounded-sm text-[9px]" /> : <UserCircleIcon aria-hidden weight={navWeight(accountActive)} />}
          Account
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" className="w-64 bg-card [&_[role^=menuitem]]:min-h-10">
          {user && (
            <>
              <div className="flex min-w-0 flex-col p-2">
                <span className="truncate text-sm font-medium">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground">{user.email}</span>
              </div>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuGroup>
            {MORE_NAV.map(({ href, label, icon: Icon }) => (
              <DropdownMenuItem key={href} render={<Link href={href} />}>
                <Icon />
                {label}
              </DropdownMenuItem>
            ))}
            {user ? (
              <DropdownMenuItem render={<Link href="/profile" />}>
                <CircleUserIcon />
                Profile
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem render={<Link href={pathname.startsWith("/login") ? "/login" : loginHref(pathname)} />}>
                <LogInIcon />
                Log in
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
            <DropdownMenuRadioItem value="light">
              <SunIcon />
              Light theme
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">
              <MoonIcon />
              Dark theme
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">
              <MonitorIcon />
              System theme
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          {user && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem variant="destructive" onClick={signOut}>
                  <LogOutIcon />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
