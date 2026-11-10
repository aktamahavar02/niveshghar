import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import { ActivityIndicator, type TextInputProps, View } from "react-native";
import z from "zod";

import { Card } from "@/components/blocks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Text } from "@/components/ui/text";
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
  if (typeof error === "object") {
    if (typeof (error as { message?: unknown }).message === "string") return (error as { message: string }).message;
    // A form-level schema reports errors per field: { email: [issue], password: [issue] }.
    for (const value of Object.values(error)) {
      const message = firstMessage(value);
      if (message) return message;
    }
  }
  return null;
}

function Field({ label, ...input }: TextInputProps & { label: string }) {
  const id = `field-${label.toLowerCase()}`;
  return (
    <View className="gap-1.5">
      <Label nativeID={id}>{label}</Label>
      <Input {...input} aria-labelledby={id} accessibilityLabel={label} className="h-12" />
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
                <View accessibilityRole="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3">
                  <Text className="text-sm text-destructive">{formError}</Text>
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
              <Button
                onPress={form.handleSubmit}
                disabled={isSubmitting}
                size="lg"
                className="mt-1 h-12"
              >
                {isSubmitting ? (
                  <ActivityIndicator className="text-primary-foreground" />
                ) : (
                  <Text className="text-base font-semibold">{mode === "in" ? "Sign in" : "Create account"}</Text>
                )}
              </Button>
            </View>
          );
        }}
      </form.Subscribe>
    </Card>
  );
}

export const SignIn = () => <AuthForm mode="in" />;
export const SignUp = () => <AuthForm mode="up" />;
