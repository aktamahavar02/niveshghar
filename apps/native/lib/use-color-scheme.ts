import { useColorScheme as useNativewindColorScheme } from "nativewind";

/** The phone's light or dark setting. NativeWind tracks it, so `dark:` classes and the theme stay in step. */
export function useColorScheme() {
  const { colorScheme } = useNativewindColorScheme();
  const scheme = colorScheme ?? "light";
  return { colorScheme: scheme, isDarkColorScheme: scheme === "dark" };
}
