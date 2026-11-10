import { Stack, useRouter } from "expo-router";

import { Button, Message } from "@/components/blocks";

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: "Not found" }} />
      <Message
        title="This screen doesn't exist"
        action={<Button onPress={() => router.replace("/")}>Go to projects</Button>}
      />
    </>
  );
}
