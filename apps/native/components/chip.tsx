import type React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

/** A toggle pill for filters and sort choices. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={
        selected
          ? "h-9 justify-center rounded-full bg-blue-600 px-3.5"
          : "h-9 justify-center rounded-full border border-neutral-300 px-3.5 active:bg-neutral-100 dark:border-neutral-700 dark:active:bg-neutral-800"
      }
    >
      <Text className={selected ? "text-sm font-medium text-white" : "text-sm text-neutral-800 dark:text-neutral-200"}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * A labelled, sideways-scrolling row of chips. It runs to the screen edges (the header has 16px side padding),
 * so chips slide under the edge instead of being cut off at the padding.
 */
export function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="-mx-4 flex-row items-center">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="items-center gap-2 px-4"
        accessibilityLabel={label}
      >
        <Text className="mr-1 text-xs font-medium uppercase tracking-wide text-neutral-500">{label}</Text>
        {children}
      </ScrollView>
    </View>
  );
}
