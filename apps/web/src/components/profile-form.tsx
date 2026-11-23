"use client";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { Input } from "@niveshghar/ui/components/input";
import { AREA_UNITS, type AreaUnit } from "@niveshghar/api/preferences";
import { Label } from "@niveshghar/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@niveshghar/ui/components/radio-group";
import { Skeleton } from "@niveshghar/ui/components/skeleton";
import { useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import z from "zod";

import { GOOGLE_AVAILABLE, type MapProvider, setMapProvider, useMapProvider } from "@/components/map/provider";
import { authClient } from "@/lib/auth-client";
import { loginHref } from "@/lib/login-redirect";
import { queryClient, trpc } from "@/utils/trpc";

import { AREA_UNIT_INFO, formatArea } from "./properties/constants";
import { useAreaUnit } from "./properties/use-area-unit";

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
                  aria-describedby={field.state.meta.errors.length > 0 ? `${field.name}-error` : undefined}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                />
                {field.state.meta.errors.map((error, i) => (
                  <p key={error?.message} id={i === 0 ? `${field.name}-error` : undefined} className="text-xs text-destructive">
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

/** Settings that change how the app shows data. Saved to the database, so they follow the user. */
function PreferencesCard() {
  const unit = useAreaUnit();
  const key = trpc.preferences.get.queryKey();
  const mutation = useMutation(
    trpc.preferences.set.mutationOptions({
      // Switch straight away everywhere and undo it if saving fails.
      onMutate: async ({ areaUnit }) => {
        await queryClient.cancelQueries({ queryKey: key });
        const previous = queryClient.getQueryData(key);
        queryClient.setQueryData(key, { areaUnit });
        return { previous };
      },
      onError: (error, _input, context) => {
        queryClient.setQueryData(key, context?.previous);
        toast.error(error.message);
      },
      onSuccess: () => toast.success("Preference saved"),
      onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
    }),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Preferences</CardTitle>
        <CardDescription>How areas and prices per area are shown across the app.</CardDescription>
      </CardHeader>
      <CardContent>
        <RadioGroup
          value={unit}
          onValueChange={(v) => mutation.mutate({ areaUnit: v as AreaUnit })}
          aria-label="Area unit"
          className="gap-3"
        >
          {AREA_UNITS.map((u) => (
            <Label key={u} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-normal max-md:min-h-10">
              <RadioGroupItem value={u} />
              {AREA_UNIT_INFO[u].label}
              <span className="whitespace-nowrap text-muted-foreground">
                {AREA_UNIT_INFO[u].short} · 100 m² = {formatArea(100, u)}
              </span>
            </Label>
          ))}
        </RadioGroup>
      </CardContent>
    </Card>
  );
}

const MAP_OPTIONS: { value: MapProvider; label: string; note: string }[] = [
  { value: "osm", label: "OpenStreetMap", note: "Open, community-made map" },
  { value: "google", label: "Google Maps", note: "Satellite view and Google's metro lines" },
];

/** Which map the search map and project pages use. Kept on this device rather than the account. */
function MapCard() {
  const provider = useMapProvider();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Map</CardTitle>
        <CardDescription>The map used on the Map page. Saved on this device.</CardDescription>
      </CardHeader>
      <CardContent>
        <RadioGroup
          value={provider}
          onValueChange={(v) => {
            setMapProvider(v as MapProvider);
            toast.success("Map changed");
          }}
          aria-label="Map"
          className="gap-3"
        >
          {MAP_OPTIONS.map((o) => (
            <Label key={o.value} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-normal max-md:min-h-10">
              <RadioGroupItem value={o.value} />
              {o.label}
              <span className="text-muted-foreground">{o.note}</span>
            </Label>
          ))}
        </RadioGroup>
      </CardContent>
    </Card>
  );
}

export default function ProfileForm() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  useEffect(() => {
    if (!isPending && !session) router.replace(loginHref("/profile"));
  }, [isPending, session, router]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 p-6">
      {session ? (
        <>
          <NameForm user={session.user} />
          <PreferencesCard />
          {GOOGLE_AVAILABLE && <MapCard />}
        </>
      ) : (
        <Skeleton className="h-64 w-full" />
      )}
    </div>
  );
}
