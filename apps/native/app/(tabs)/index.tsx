import { KNOWN_TYPES, type Inventory, type ListSort } from "@niveshghar/api/rera/types";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, FlatList, ScrollView, Text, TextInput, View } from "react-native";

import { Chip } from "@/components/chip";
import { ProjectRow } from "@/components/project-row";
import { SEARCH_FIELD, TabHeader } from "@/components/tab-header";
import { Button, Loading, Message } from "@/components/ui";
import { TYPE_LABELS } from "@/lib/format";
import { useDebounced } from "@/lib/use-debounced";
import { trpc } from "@/utils/trpc";

const SORTS: { value: ListSort; label: string }[] = [
  { value: "relevance", label: "Default" },
  { value: "cost-asc", label: "Price ↑" },
  { value: "cost-desc", label: "Price ↓" },
  { value: "ppsf-asc", label: "₹/sq ft ↑" },
  { value: "sold-desc", label: "Most sold" },
];

/** Project search: text, type and sort, over every GujRERA project (no map area on the phone yet). */
export default function ProjectsTab() {
  const [text, setText] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const [sort, setSort] = useState<ListSort>("relevance");
  const query = useDebounced(text.trim());
  const tooShort = query.length === 1;

  const list = useInfiniteQuery(
    trpc.rera.list.infiniteQueryOptions(
      {
        query: query || undefined,
        sort,
        criteria: {
          types: [...types].sort(),
          budgetMin: null,
          budgetMax: null,
          sizeMinM2: null,
          sizeMaxM2: null,
          possessionByYear: null,
          hideFullyBooked: false,
          recentOnly: false,
        },
      },
      { getNextPageParam: (last) => last.nextOffset, enabled: !tooShort },
    ),
  );

  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const inventory: Record<string, Inventory> = Object.assign({}, ...(list.data?.pages.map((p) => p.inventory) ?? []));
  const toggleType = (t: string) => setTypes((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));

  return (
    <View className="flex-1 bg-white dark:bg-neutral-950">
      <TabHeader title="Projects">
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Project, area, developer or RERA no."
          placeholderTextColor="#a3a3a3"
          className={SEARCH_FIELD}
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
          accessibilityLabel="Search projects"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {KNOWN_TYPES.map((t) => (
            <Chip key={t} label={TYPE_LABELS[t] ?? t} selected={types.includes(t)} onPress={() => toggleType(t)} />
          ))}
          <View className="w-px bg-neutral-200 dark:bg-neutral-800" />
          {SORTS.map((s) => (
            <Chip key={s.value} label={s.label} selected={sort === s.value} onPress={() => setSort(s.value)} />
          ))}
        </ScrollView>
      </TabHeader>

      {tooShort ? (
        <Message title="Type at least 2 letters" />
      ) : list.isPending ? (
        <Loading />
      ) : list.isError ? (
        <Message
          title="Could not load projects"
          body={list.error.message}
          action={<Button onPress={() => list.refetch()}>Try again</Button>}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(p) => String(p.id)}
          renderItem={({ item }) => <ProjectRow p={item} inventory={inventory[item.id]} />}
          onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage()}
          onEndReachedThreshold={0.5}
          keyboardDismissMode="on-drag"
          contentInsetAdjustmentBehavior="automatic"
          refreshing={list.isRefetching && !list.isFetchingNextPage}
          onRefresh={() => list.refetch()}
          ListEmptyComponent={
            <Message title="No projects found" body={query ? `Nothing matches “${query}”.` : undefined} />
          }
          ListFooterComponent={
            list.isFetchingNextPage ? (
              <ActivityIndicator className="py-4" />
            ) : items.length > 0 && !list.hasNextPage ? (
              <Text className="py-4 text-center text-xs text-neutral-500">{items.length} projects</Text>
            ) : undefined
          }
        />
      )}
    </View>
  );
}
