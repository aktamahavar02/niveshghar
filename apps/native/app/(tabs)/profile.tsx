import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";

import { SignIn } from "@/components/sign-in";
import { SignUp } from "@/components/sign-up";
import { TabHeader } from "@/components/tab-header";
import { Button, Card, Loading, Row } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { queryClient } from "@/utils/trpc";

export default function ProfileTab() {
  const { data: session, isPending } = authClient.useSession();
  const [mode, setMode] = useState<"in" | "up">("in");

  return (
    <View className="flex-1 bg-neutral-50 dark:bg-neutral-950">
      <TabHeader title="Profile" />
      {isPending ? (
        <Loading />
      ) : (
        <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerClassName="gap-4 p-4" keyboardShouldPersistTaps="handled">
            {session ? (
              <Card title="Account">
                <Row label="Name" value={session.user.name} />
                <Row label="Email" value={session.user.email} />
                <Button
                  variant="outline"
                  onPress={async () => {
                    await authClient.signOut();
                    // Signed-in data (saved projects, full details) must not linger after sign-out.
                    queryClient.clear();
                  }}
                >
                  Sign out
                </Button>
              </Card>
            ) : (
              <>
                <Text className="text-sm text-neutral-600 dark:text-neutral-400">
                  Sign in to see full project details, save projects and sync them with the website.
                </Text>
                {mode === "in" ? <SignIn /> : <SignUp />}
                <Pressable onPress={() => setMode(mode === "in" ? "up" : "in")} className="min-h-11 items-center justify-center">
                  <Text className="text-sm font-medium text-blue-600">
                    {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
                  </Text>
                </Pressable>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}
