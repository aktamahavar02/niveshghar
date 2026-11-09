import { Pressable, Text } from "react-native";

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
