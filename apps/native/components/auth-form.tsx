import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, type TextInputProps, View } from "react-native";
import z from "zod";

import { Card } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { queryClient } from "@/utils/trpc";

const email = z.string().trim().min(1, "Email is required").email("Enter a valid email address");
const password = z.string().min(1, "Password is required").min(8, "Use at least 8 characters");
const signInSchema = z.object({ name: z.string(), email, password });
const signUpSchema = z.object({
  name: z.string().trim().min(1, "Name is required").min(2, "Name must be at least 2 characters"),
  email,
  password,
});

/** First message out of a TanStack Form / zod error map entry. */
function firstMessage(error: unknown): string | null {
  if (!error) return null;
  if (typeof error === "string") return error;
  if (Array.isArray(error)) {
    for (const issue of error) {
      const message = firstMessage(issue);
      if (message) return message;
    }
    return null;
  }
  if (typeof error === "object" && typeof (error as { message?: unknown }).message === "string")
    return (error as { message: string }).message;
  return null;
}

function Field({ label, ...input }: TextInputProps & { label: string }) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{label}</Text>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor="#a3a3a3"
        className="h-12 rounded-lg border border-neutral-300 bg-white px-3 text-base text-neutral-900 focus:border-blue-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
      />
    </View>
  );
}

/** Sign-in and sign-up share one form: sign-up only adds the name field. */
function AuthForm({ mode }: { mode: "in" | "up" }) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    defaultValues: { name: "", email: "", password: "" },
    validators: { onSubmit: mode === "in" ? signInSchema : signUpSchema },
    onSubmit: async ({ value, formApi }) => {
      const callbacks = {
        onError(e: { error?: { message?: string } }) {
          setError(e.error?.message || (mode === "in" ? "Could not sign in" : "Could not create the account"));
        },
        onSuccess() {
          setError(null);
          formApi.reset();
          queryClient.refetchQueries();
        },
      };
      if (mode === "in")
        await authClient.signIn.email({ email: value.email.trim(), password: value.password }, callbacks);
      else
        await authClient.signUp.email(
          { name: value.name.trim(), email: value.email.trim(), password: value.password },
          callbacks,
        );
    },
  });
  const clearError = () => error && setError(null);

  return (
    <Card title={mode === "in" ? "Sign in" : "Create an account"}>
      <form.Subscribe
        selector={(s) => ({ isSubmitting: s.isSubmitting, validationError: firstMessage(s.errorMap.onSubmit) })}
      >
        {({ isSubmitting, validationError }) => {
          const formError = error ?? validationError;
          return (
            <View className="gap-3">
              {formError && (
                <View accessibilityRole="alert" className="rounded-lg bg-red-50 p-3 dark:bg-red-950">
                  <Text className="text-sm text-red-700 dark:text-red-300">{formError}</Text>
                </View>
              )}
              {mode === "up" && (
                <form.Field name="name">
                  {(field) => (
                    <Field
                      label="Name"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChangeText={(v) => (field.handleChange(v), clearError())}
                      autoComplete="name"
                      textContentType="name"
                      returnKeyType="next"
                    />
                  )}
                </form.Field>
              )}
              <form.Field name="email">
                {(field) => (
                  <Field
                    label="Email"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChangeText={(v) => (field.handleChange(v), clearError())}
                    placeholder="you@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="next"
                  />
                )}
              </form.Field>
              <form.Field name="password">
                {(field) => (
                  <Field
                    label="Password"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChangeText={(v) => (field.handleChange(v), clearError())}
                    secureTextEntry
                    autoComplete={mode === "in" ? "current-password" : "new-password"}
                    textContentType={mode === "in" ? "password" : "newPassword"}
                    returnKeyType="go"
                    onSubmitEditing={form.handleSubmit}
                  />
                )}
              </form.Field>
              <Pressable
                onPress={form.handleSubmit}
                disabled={isSubmitting}
                accessibilityRole="button"
                className="mt-1 h-12 items-center justify-center rounded-lg bg-blue-600 active:opacity-80 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text className="text-base font-semibold text-white">{mode === "in" ? "Sign in" : "Create account"}</Text>
                )}
              </Pressable>
            </View>
          );
        }}
      </form.Subscribe>
    </Card>
  );
}

export const SignIn = () => <AuthForm mode="in" />;
export const SignUp = () => <AuthForm mode="up" />;
