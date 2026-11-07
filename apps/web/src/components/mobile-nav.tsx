"use client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@niveshghar/ui/components/dropdown-menu";
import { cn } from "@niveshghar/ui/lib/utils";
import { CircleUserIcon, LogInIcon, LogOutIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";

import { authClient } from "@/lib/auth-client";

import { isNavActive, NAV } from "./app-sidebar";
import UserAvatar from "./user-avatar";
import { useSignOut } from "./user-menu";

const TAB =
  "flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium outline-none focus-visible:bg-muted [&_svg]:size-5";
const tone = (active: boolean) => (active ? "text-primary" : "text-muted-foreground");

/** The phone's stand-in for the sidebar. Theme and account share a tab, since a tab bar has room for five. */
export default function MobileNav() {
  const pathname = usePathname();
  const { setTheme } = useTheme();
  const { data: session } = authClient.useSession();
  const signOut = useSignOut();
  const user = session?.user;
  const accountActive = pathname.startsWith("/profile") || pathname.startsWith("/login");

  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isNavActive(href, pathname);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn(TAB, tone(active))}>
            <Icon aria-hidden />
            {label}
          </Link>
        );
      })}

      <DropdownMenu>
        <DropdownMenuTrigger className={cn(TAB, tone(accountActive))}>
          {user ? <UserAvatar name={user.name} image={user.image} /> : <CircleUserIcon aria-hidden />}
          Account
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" className="w-64 bg-card">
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
            {user ? (
              <DropdownMenuItem render={<Link href="/profile" />}>
                <CircleUserIcon />
                Profile
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem render={<Link href="/login" />}>
                <LogInIcon />
                Login
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => setTheme("light")}>
              <SunIcon />
              Light theme
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme("dark")}>
              <MoonIcon />
              Dark theme
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme("system")}>
              <MonitorIcon />
              System theme
            </DropdownMenuItem>
          </DropdownMenuGroup>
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
