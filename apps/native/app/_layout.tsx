import "../global.css";

import { PortalHost } from "@rn-primitives/portal";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router/stack";
import { ThemeProvider } from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useColorScheme } from "@/lib/use-color-scheme";
import { NAV_THEME } from "@/lib/theme";
import { queryClient } from "@/utils/trpc";

export const unstable_settings = {
  anchor: "(tabs)",
};

/** Tabs at the root; project and developer screens push over them, so any tab can open either. */
export default function RootLayout() {
  const { colorScheme } = useColorScheme();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={NAV_THEME[colorScheme]}>
        <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Stack screenOptions={{ headerBackButtonDisplayMode: "minimal" }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="project/[id]" options={{ title: "" }} />
            <Stack.Screen name="developer/[id]" options={{ title: "" }} />
          </Stack>
          {/* Overlays (menus, popovers) from react-native-reusables render here, above every screen. */}
          <PortalHost />
        </GestureHandlerRootView>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
