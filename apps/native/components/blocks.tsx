import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";

import { Badge as UIBadge } from "@/components/ui/badge";
import { Button as UIButton } from "@/components/ui/button";
import { Card as UICard, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress as UIProgress } from "@/components/ui/progress";
import { Text } from "@/components/ui/text";

/**
 * App-level building blocks shared by every screen. They compose the react-native-reusables components in
 * components/ui (the mobile counterpart of the web app's shadcn components), so styling lives in one place.
 */

export function Badge({ children, tone = "outline" }: { children: ReactNode; tone?: "outline" | "primary" | "warn" }) {
  if (tone === "primary")
    return (
      <UIBadge variant="secondary" className="rounded-md bg-blue-50 dark:bg-blue-950">
        <Text className="text-blue-700 dark:text-blue-300">{children}</Text>
      </UIBadge>
    );
  if (tone === "warn")
    return (
      <UIBadge variant="secondary" className="rounded-md bg-amber-50 dark:bg-amber-950">
        <Text className="text-amber-800 dark:text-amber-300">{children}</Text>
      </UIBadge>
    );
  return (
    <UIBadge variant="outline" className="rounded-md">
      <Text>{children}</Text>
    </UIBadge>
  );
}

/** A card with an optional title; children stack with even spacing. */
export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <UICard className="gap-3 py-4">
      {title && (
        <CardHeader className="px-4">
          <CardTitle>{title}</CardTitle>
        </CardHeader>
      )}
      <CardContent className="gap-3 px-4">{children}</CardContent>
    </UICard>
  );
}

/** A label and value on one line, for fact lists. */
export function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <View className="flex-row justify-between gap-4">
      <Text className="text-sm text-muted-foreground">{label}</Text>
      {typeof value === "string" || typeof value === "number" ? (
        <Text className="shrink text-right text-sm font-medium">{value}</Text>
      ) : (
        value
      )}
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[45%] flex-1 gap-0.5 rounded-lg bg-muted p-3">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className="font-semibold">{value}</Text>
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
    <UIButton
      onPress={onPress}
      disabled={disabled}
      variant={variant === "primary" ? "default" : "outline"}
      size="lg"
    >
      <Text>{children}</Text>
    </UIButton>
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
      <Text className="text-center font-semibold">{title}</Text>
      {body && <Text className="text-center text-sm text-muted-foreground">{body}</Text>}
      {action && <View className="mt-2">{action}</View>}
    </View>
  );
}

/** A thin bar for a 0–100 percentage. */
export function Progress({ value }: { value: number }) {
  return (
    <UIProgress
      value={Math.max(0, Math.min(100, value))}
      className="bg-muted"
      indicatorClassName="bg-blue-600"
    />
  );
}
