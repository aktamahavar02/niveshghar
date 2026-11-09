import type { DeveloperSort } from "@niveshghar/api/developer/types";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { Chip } from "@/components/chip";
import { SEARCH_FIELD, TabHeader } from "@/components/tab-header";
import { Badge, Button, Loading, Message } from "@/components/ui";
import { useDebounced } from "@/lib/use-debounced";
import { trpc } from "@/utils/trpc";

const SORTS: { value: DeveloperSort; label: string }[] = [
  { value: "projects", label: "Most projects" },
  { value: "units", label: "Most units" },
  { value: "name", label: "A–Z" },
];

export default function DevelopersTab() {
  const [text, setText] = useState("");
  const [sort, setSort] = useState<DeveloperSort>("projects");
  const query = useDebounced(text.trim());

  const list = useInfiniteQuery(
    trpc.developer.list.infiniteQueryOptions(
      { query: query || undefined, sort },
      { getNextPageParam: (last) => last.nextOffset ?? undefined },
    ),
  );
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const total = list.data?.pages[0]?.total;

  return (
    <View className="flex-1 bg-white dark:bg-neutral-950">
      <TabHeader title="Developers">
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Developer name"
          placeholderTextColor="#a3a3a3"
          className={SEARCH_FIELD}
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
          accessibilityLabel="Search developers"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {SORTS.map((s) => (
            <Chip key={s.value} label={s.label} selected={sort === s.value} onPress={() => setSort(s.value)} />
          ))}
        </ScrollView>
      </TabHeader>

      {list.isPending ? (
        <Loading />
      ) : list.isError ? (
        <Message
          title="Could not load developers"
          body={list.error.message}
          action={<Button onPress={() => list.refetch()}>Try again</Button>}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(d) => String(d.id)}
          renderItem={({ item: d }) => (
            <Link href={{ pathname: "/developer/[id]", params: { id: d.id } }} asChild>
              <Pressable className="gap-1.5 border-b border-neutral-200 px-4 py-3 active:bg-neutral-100 dark:border-neutral-800 dark:active:bg-neutral-900">
                <Text numberOfLines={1} className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">
                  {d.name}
                </Text>
                <Text numberOfLines={1} className="text-xs text-neutral-500 dark:text-neutral-400">
                  {[d.type, d.district].filter(Boolean).join(" · ") || "—"}
                </Text>
                <View className="flex-row flex-wrap gap-1.5">
                  <Badge tone="primary">{`${d.projects} project${d.projects === 1 ? "" : "s"}`}</Badge>
                  {d.withInventory > 0 && <Badge>{`${d.booked.toLocaleString("en-IN")} of ${d.units.toLocaleString("en-IN")} units sold`}</Badge>}
                  {d.late > 0 && <Badge tone="warn">{`${d.late} past deadline`}</Badge>}
                </View>
              </Pressable>
            </Link>
          )}
          onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage()}
          onEndReachedThreshold={0.5}
          keyboardDismissMode="on-drag"
          contentInsetAdjustmentBehavior="automatic"
          refreshing={list.isRefetching && !list.isFetchingNextPage}
          onRefresh={() => list.refetch()}
          ListHeaderComponent={
            total != null ? (
              <Text className="px-4 pt-3 pb-1 text-xs text-neutral-500">{`${total.toLocaleString("en-IN")} developers`}</Text>
            ) : undefined
          }
          ListEmptyComponent={<Message title="No developers found" />}
          ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator className="py-4" /> : undefined}
        />
      )}
    </View>
  );
}
