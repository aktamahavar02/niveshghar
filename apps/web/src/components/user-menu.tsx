import { Button, buttonVariants } from "@niveshghar/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@niveshghar/ui/components/dropdown-menu";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { CircleUserIcon, LogInIcon, LogOutIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { loginHref } from "@/lib/login-redirect";
import { queryClient } from "@/utils/trpc";

import UserAvatar from "./user-avatar";

/** Saved projects and details are cached per browser, not per user, so signing out clears them. */
export function useSignOut() {
  const router = useRouter();
  return () => {
    authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          // Leave first, then drop the cache: resetting while a signed-in page is still mounted refetches its
          // queries, which now fail with "Authentication required".
          router.push("/");
          queryClient.clear();
        },
        onError: (ctx) => {
          toast.error(`Could not sign out: ${ctx.error.message || ctx.error.statusText}. Check your connection and try again.`);
        },
      },
    });
  };
}

export default function UserMenu({ collapsed }: { collapsed: boolean }) {
  const signOut = useSignOut();
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <Skeleton className={collapsed ? "size-9 self-center" : "h-9 w-full"} />;
  }

  if (!session) {
    return (
      <Link
        href={pathname.startsWith("/login") ? "/login" : loginHref(pathname)}
        aria-label="Log in"
        title={collapsed ? "Log in" : undefined}
        className={buttonVariants({
          variant: "ghost",
          size: collapsed ? "icon-lg" : "lg",
          className: collapsed ? "self-center" : "justify-start",
        })}
      >
        <LogInIcon data-icon={collapsed ? undefined : "inline-start"} />
        {!collapsed && "Log in"}
      </Link>
    );
  }

  const { name, email, image } = session.user;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size={collapsed ? "icon-lg" : "lg"}
            className={collapsed ? "self-center" : "justify-start px-0"}
            aria-label="Account"
            title={collapsed ? name : undefined}
          />
        }
      >
        <UserAvatar name={name} image={image} />
        {!collapsed && <span className="truncate">{name}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="end" className="w-72 bg-card">
        <div className="flex items-center gap-3 p-2">
          <UserAvatar name={name} image={image} />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="truncate text-xs text-muted-foreground" title={email}>{email}</span>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link href="/profile" />}>
            <CircleUserIcon />
            Profile
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            variant="destructive"
            onClick={signOut}
          >
            <LogOutIcon />
            Log out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
