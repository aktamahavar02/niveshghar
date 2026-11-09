import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

/** Small building blocks shared by every screen, styled with NativeWind. */

export function Badge({ children, tone = "outline" }: { children: ReactNode; tone?: "outline" | "primary" | "warn" }) {
  return (
    <View
      className={
        tone === "primary"
          ? "rounded-md bg-blue-50 px-2 py-0.5 dark:bg-blue-950"
          : tone === "warn"
            ? "rounded-md bg-amber-50 px-2 py-0.5 dark:bg-amber-950"
            : "rounded-md border border-neutral-200 px-2 py-0.5 dark:border-neutral-800"
      }
    >
      <Text
        className={
          tone === "primary"
            ? "text-xs font-semibold text-blue-700 dark:text-blue-300"
            : tone === "warn"
              ? "text-xs font-medium text-amber-800 dark:text-amber-300"
              : "text-xs text-neutral-700 dark:text-neutral-300"
        }
      >
        {children}
      </Text>
    </View>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View className="gap-3 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      {title && <Text className="text-base font-semibold text-neutral-900 dark:text-neutral-100">{title}</Text>}
      {children}
    </View>
  );
}

/** A label and value on one line, for fact lists. */
export function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <View className="flex-row justify-between gap-4">
      <Text className="text-sm text-neutral-500 dark:text-neutral-400">{label}</Text>
      {typeof value === "string" || typeof value === "number" ? (
        <Text className="shrink text-right text-sm font-medium text-neutral-900 dark:text-neutral-100">{value}</Text>
      ) : (
        value
      )}
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[45%] flex-1 gap-0.5 rounded-lg bg-neutral-100 p-3 dark:bg-neutral-800">
      <Text className="text-xs text-neutral-500 dark:text-neutral-400">{label}</Text>
      <Text className="text-base font-semibold text-neutral-900 dark:text-neutral-100">{value}</Text>
    </View>
  );
}

export function Button({
  children,
  onPress,
  variant = "primary",
  disabled,
}: {
  children: string;
  onPress: () => void;
  variant?: "primary" | "outline";
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      className={
        variant === "primary"
          ? "min-h-11 items-center justify-center rounded-lg bg-blue-600 px-4 active:opacity-80 disabled:opacity-50"
          : "min-h-11 items-center justify-center rounded-lg border border-neutral-300 px-4 active:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:active:bg-neutral-800"
      }
    >
      <Text
        className={
          variant === "primary"
            ? "font-semibold text-white"
            : "font-medium text-neutral-900 dark:text-neutral-100"
        }
      >
        {children}
      </Text>
    </Pressable>
  );
}

export function Loading() {
  return (
    <View className="flex-1 items-center justify-center p-8">
      <ActivityIndicator />
    </View>
  );
}

export function Message({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <View className="flex-1 items-center justify-center gap-2 p-8">
      <Text className="text-center text-base font-semibold text-neutral-900 dark:text-neutral-100">{title}</Text>
      {body && <Text className="text-center text-sm text-neutral-500 dark:text-neutral-400">{body}</Text>}
      {action && <View className="mt-2">{action}</View>}
    </View>
  );
}

/** A thin bar for a 0–100 percentage. */
export function Progress({ value }: { value: number }) {
  return (
    <View className="h-2 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
      <View className="h-full rounded-full bg-blue-600" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </View>
  );
}
