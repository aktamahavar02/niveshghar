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
          : "h-9 justify-center rounded-full border border-input px-3.5 active:bg-accent"
      }
    >
      <Text className={selected ? "text-sm font-medium text-white" : "text-sm text-foreground"}>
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
        <Text className="mr-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</Text>
        {children}
      </ScrollView>
    </View>
  );
}
