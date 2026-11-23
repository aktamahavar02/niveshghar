"use client";
import { Button } from "@niveshghar/ui/components/button";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BookmarkIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { loginHref } from "@/lib/login-redirect";
import { queryClient, trpc } from "@/utils/trpc";

/** Save or unsave a project. `labelled` shows text, for the details panel; otherwise it is icon only. */
export default function SaveButton({
  projectId,
  labelled = false,
  className,
}: {
  projectId: number;
  labelled?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const signedIn = !!session;
  const idsKey = trpc.rera.savedIds.queryKey();
  const ids = useQuery({ ...trpc.rera.savedIds.queryOptions(), enabled: signedIn, staleTime: 5 * 60_000 });
  const saved = signedIn && !!ids.data?.includes(projectId);

  const mutation = useMutation(
    trpc.rera.setSaved.mutationOptions({
      // Flip the icon straight away and undo it if the server refuses.
      onMutate: async ({ id, saved: next }) => {
        await queryClient.cancelQueries({ queryKey: idsKey });
        const previous = queryClient.getQueryData(idsKey);
        queryClient.setQueryData(idsKey, (old) => {
          const rest = (old ?? []).filter((x) => x !== id);
          return next ? [...rest, id] : rest;
        });
        return { previous };
      },
      onError: (error, _input, context) => {
        queryClient.setQueryData(idsKey, context?.previous);
        toast.error(error.message);
      },
      onSettled: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: idsKey }),
          queryClient.invalidateQueries({ queryKey: trpc.rera.saved.queryKey() }),
        ]),
    }),
  );

  const toggle = () => {
    // Until the session is known, a signed-in user would be told to log in.
    if (isPending) return;
    if (!signedIn) {
      toast("Log in to save properties", { action: { label: "Log in", onClick: () => router.push(loginHref(pathname)) } });
      return;
    }
    mutation.mutate({ id: projectId, saved: !saved });
  };

  const label = saved ? "Remove from saved" : "Save property";
  return (
    <Button
      variant={labelled ? "outline" : "ghost"}
      size={labelled ? "sm" : "icon-sm"}
      className={className}
      aria-label={label}
      aria-pressed={saved}
      title={label}
      onClick={toggle}
    >
      <BookmarkIcon data-icon={labelled ? "inline-start" : undefined} className={saved ? "fill-current" : undefined} />
      {labelled && (saved ? "Saved" : "Save")}
    </Button>
  );
}
