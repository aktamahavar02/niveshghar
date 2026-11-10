import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Title block for a tab screen. Tabs have no navigation header, so this also clears the status bar. */
export function TabHeader({ title, children }: { title: string; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="gap-3 border-b border-border bg-background px-4 pb-3"
      style={{ paddingTop: insets.top + 8 }}
    >
      <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Rounded search field look, shared by the Projects and Developers tabs. */
export const SEARCH_FIELD =
  "h-11 rounded-xl bg-muted px-3 text-base text-foreground";
