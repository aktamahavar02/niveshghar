import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Alert, Pressable, useColorScheme } from "react-native";

import { authClient } from "@/lib/auth-client";
import { queryClient, trpc } from "@/utils/trpc";

/** Save or unsave a project. Signed-out users are offered the Profile tab to sign in. */
export function SaveButton({ projectId }: { projectId: number }) {
  const router = useRouter();
  const dark = useColorScheme() === "dark";
  const { data: session } = authClient.useSession();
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
        Alert.alert("Could not save", error.message);
      },
      onSettled: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: idsKey }),
          queryClient.invalidateQueries({ queryKey: trpc.rera.saved.queryKey() }),
        ]),
    }),
  );

  const toggle = () => {
    if (!signedIn) {
      Alert.alert("Sign in to save projects", undefined, [
        { text: "Cancel", style: "cancel" },
        { text: "Sign in", onPress: () => router.navigate("/profile") },
      ]);
      return;
    }
    mutation.mutate({ id: projectId, saved: !saved });
  };

  return (
    <Pressable
      onPress={toggle}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={saved ? "Remove from saved" : "Save project"}
      accessibilityState={{ selected: saved }}
      className="size-11 items-center justify-center rounded-full active:bg-neutral-100 dark:active:bg-neutral-800"
    >
      <Ionicons
        name={saved ? "bookmark" : "bookmark-outline"}
        size={22}
        color={saved ? "#2563eb" : dark ? "#d4d4d4" : "#404040"}
      />
    </Pressable>
  );
}
