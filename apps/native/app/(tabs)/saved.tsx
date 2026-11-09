import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { FlatList, View } from "react-native";

import { ProjectRow } from "@/components/project-row";
import { TabHeader } from "@/components/tab-header";
import { Button, Loading, Message } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

export default function SavedTab() {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const saved = useQuery({ ...trpc.rera.saved.queryOptions(), enabled: !!session });

  return (
    <View className="flex-1 bg-white dark:bg-neutral-950">
      <TabHeader title="Saved" />
      {sessionPending ? (
        <Loading />
      ) : !session ? (
        <Message
          title="Sign in to see saved projects"
          body="Saved projects sync between the app and the website."
          action={<Button onPress={() => router.navigate("/profile")}>Sign in</Button>}
        />
      ) : saved.isPending ? (
        <Loading />
      ) : saved.isError ? (
        <Message
          title="Could not load saved projects"
          body={saved.error.message}
          action={<Button onPress={() => saved.refetch()}>Try again</Button>}
        />
      ) : (
        <FlatList
          data={saved.data.markers}
          keyExtractor={(p) => String(p.id)}
          renderItem={({ item }) => <ProjectRow p={item} inventory={saved.data.inventory[item.id]} />}
          contentInsetAdjustmentBehavior="automatic"
          refreshing={saved.isRefetching}
          onRefresh={() => saved.refetch()}
          ListEmptyComponent={
            <Message title="No saved projects yet" body="Tap the bookmark on any project to keep it here." />
          }
        />
      )}
    </View>
  );
}
