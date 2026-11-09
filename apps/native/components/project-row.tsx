import type { Inventory, MapProject } from "@niveshghar/api/rera/types";
import { Link } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { SaveButton } from "@/components/save-button";
import { Badge } from "@/components/ui";
import { colorFor, priceRange, pricePerSqft, soldPercent } from "@niveshghar/api/rera/format";

/** One project in a list. Tapping opens the project screen. */
export function ProjectRow({ p, inventory }: { p: MapProject; inventory: Inventory | undefined }) {
  const price = priceRange(p);
  const sold = soldPercent(inventory);
  const rate = pricePerSqft(p);
  return (
    <View className="flex-row items-start border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      <Link href={{ pathname: "/project/[id]", params: { id: p.id } }} asChild>
        <Pressable className="flex-1 gap-1.5 py-3 pr-1 pl-4 active:bg-neutral-100 dark:active:bg-neutral-900">
          <View className="flex-row items-center gap-2">
            <View className="size-2.5 rounded-full" style={{ backgroundColor: colorFor(p.projectType) }} />
            <Text numberOfLines={1} className="flex-1 text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">
              {p.name}
            </Text>
          </View>
          <Text numberOfLines={1} className="text-xs text-neutral-500 dark:text-neutral-400">
            {p.address ?? "No address"}
          </Text>
          <View className="flex-row flex-wrap items-center gap-1.5">
            <Badge tone="primary">{price ?? "Price n/a"}</Badge>
            {sold != null && <Badge>{`${sold}% sold`}</Badge>}
            {rate != null && <Badge>{`₹${rate.toLocaleString("en-IN")}/sq ft`}</Badge>}
          </View>
          {p.promoter && (
            <Text numberOfLines={1} className="text-xs text-neutral-500 dark:text-neutral-400">
              {p.promoter}
            </Text>
          )}
        </Pressable>
      </Link>
      <View className="pt-2 pr-2">
        <SaveButton projectId={p.id} />
      </View>
    </View>
  );
}
