"use client";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Input } from "@niveshghar/ui/components/input";
import { Label } from "@niveshghar/ui/components/label";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { useForm } from "@tanstack/react-form";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import z from "zod";

import { authClient } from "@/lib/auth-client";

import UserAvatar from "./user-avatar";

const nameSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name is too long"),
});

function NameForm({ user }: { user: { name: string; email: string; image?: string | null } }) {
  const form = useForm({
    defaultValues: { name: user.name },
    validators: { onSubmit: nameSchema },
    onSubmit: async ({ value, formApi }) => {
      const name = value.name.trim();
      await authClient.updateUser(
        { name },
        {
          onSuccess: () => {
            formApi.reset({ name });
            toast.success("Name updated");
          },
          onError: (error) => {
            toast.error(error.error.message || error.error.statusText);
          },
        },
      );
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-base">
          <UserAvatar name={user.name} image={user.image} className="size-12 text-base" />
          Profile
        </CardTitle>
        <CardDescription>{user.email}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            form.handleSubmit();
          }}
          className="flex flex-col gap-4"
        >
          <form.Field name="name">
            {(field) => (
              <div className="flex flex-col gap-2">
                <Label htmlFor={field.name}>Name</Label>
                <Input
                  id={field.name}
                  name={field.name}
                  autoComplete="name"
                  value={field.state.value}
                  aria-invalid={field.state.meta.errors.length > 0}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                />
                {field.state.meta.errors.map((error) => (
                  <p key={error?.message} className="text-xs text-destructive">
                    {error?.message}
                  </p>
                ))}
              </div>
            )}
          </form.Field>

          <form.Subscribe
            selector={(state) => ({
              isSubmitting: state.isSubmitting,
              unchanged: state.values.name.trim() === user.name,
            })}
          >
            {({ isSubmitting, unchanged }) => (
              <Button type="submit" className="self-start" disabled={isSubmitting || unchanged}>
                {isSubmitting ? "Saving…" : "Save"}
              </Button>
            )}
          </form.Subscribe>
        </form>
      </CardContent>
    </Card>
  );
}

export default function ProfileForm() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, session, router]);

  return (
    <div className="mx-auto w-full max-w-md p-6">
      {session ? <NameForm user={session.user} /> : <Skeleton className="h-64 w-full" />}
    </div>
  );
}
