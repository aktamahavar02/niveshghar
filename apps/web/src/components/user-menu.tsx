import { Button } from "@niveshghar/ui/components/button";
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
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { queryClient } from "@/utils/trpc";

import UserAvatar from "./user-avatar";

/** Saved projects and details are cached per browser, not per user, so signing out clears them. */
export function useSignOut() {
  const router = useRouter();
  return () => {
    authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          queryClient.resetQueries();
          router.push("/");
        },
      },
    });
  };
}

export default function UserMenu({ collapsed }: { collapsed: boolean }) {
  const signOut = useSignOut();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <Skeleton className={collapsed ? "size-9 self-center" : "h-9 w-full"} />;
  }

  if (!session) {
    return (
      <Button
        variant="ghost"
        size={collapsed ? "icon-lg" : "lg"}
        className={collapsed ? "self-center" : "justify-start"}
        title={collapsed ? "Login" : undefined}
        nativeButton={false}
        render={<Link href="/login" aria-label="Login" />}
      >
        <LogInIcon data-icon={collapsed ? undefined : "inline-start"} />
        {!collapsed && "Login"}
      </Button>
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
