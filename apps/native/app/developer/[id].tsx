import type { DeveloperProfile, DeveloperRecord } from "@niveshghar/api/developer/types";
import type { PreviousProject } from "@niveshghar/api/rera/types";
import { useQuery } from "@tanstack/react-query";
import { Link, Stack, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Pressable, ScrollView, Text, View } from "react-native";

import { ProjectRow } from "@/components/project-row";
import { Badge, Button, Card, Loading, Message, Row, Stat } from "@/components/ui";
import { gujreraFileUrl, formatAsOf } from "@niveshghar/api/rera/format";
import { trpc } from "@/utils/trpc";

export default function DeveloperScreen() {
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const id = Number(raw);
  const dev = useQuery({ ...trpc.developer.get.queryOptions({ id }), enabled: Number.isInteger(id) && id > 0 });

  return (
    <>
      <Stack.Screen options={{ title: dev.data?.name ?? "" }} />
      {dev.isPending ? (
        <Loading />
      ) : dev.isError ? (
        <Message
          title={dev.error.data?.code === "NOT_FOUND" ? "Developer not found" : "Could not load developer"}
          body={dev.error.message}
          action={<Button onPress={() => dev.refetch()}>Try again</Button>}
        />
      ) : (
        <Profile d={dev.data} />
      )}
    </>
  );
}

function Profile({ d }: { d: DeveloperProfile }) {
  const dec = d.declared;
  return (
    <ScrollView
      className="flex-1 bg-neutral-50 dark:bg-neutral-950"
      contentContainerClassName="gap-4 pb-10"
      contentInsetAdjustmentBehavior="automatic"
    >
      <View className="gap-1 px-4 pt-4">
        <Text className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">{d.name}</Text>
        <Text className="text-sm text-neutral-600 dark:text-neutral-400">
          {[d.type, d.district].filter(Boolean).join(" · ") || "—"}
        </Text>
        {d.address && <Text className="text-sm text-neutral-600 dark:text-neutral-400">{d.address}</Text>}
      </View>

      <View className="gap-4 px-4">
        <TrackRecord r={d.record} />

        {(dec.experienceYears != null || dec.projects != null || dec.groupName || dec.website) && (
          <Card title="Declared by the developer">
            {dec.groupName && <Row label="Group" value={dec.groupName} />}
            {dec.experienceYears != null && <Row label="Experience" value={`${dec.experienceYears} years`} />}
            {dec.projects != null && <Row label="Projects" value={String(dec.projects)} />}
            {dec.completed != null && <Row label="Completed" value={String(dec.completed)} />}
            {dec.ongoing != null && <Row label="Ongoing" value={String(dec.ongoing)} />}
            {dec.website && /^https?:\/\//i.test(dec.website) && (
              <Pressable onPress={() => WebBrowser.openBrowserAsync(dec.website!)} accessibilityRole="link" className="min-h-11 justify-center">
                <Text className="text-sm text-blue-600">{dec.website}</Text>
              </Pressable>
            )}
            <Text className="text-xs text-neutral-500">Not verified by GujRERA.</Text>
          </Card>
        )}

        <Card title="Registered">
          <Row label="Incorporated" value={formatAsOf(d.incorporatedOn)} />
          <Row label="Registered with RERA" value={formatAsOf(d.registeredOn)} />
          {d.status && <Row label="Status" value={d.status} />}
        </Card>
      </View>

      <View>
        <Text className="px-4 pb-2 text-base font-semibold text-neutral-900 dark:text-neutral-100">
          {`RERA projects (${d.projects.length})`}
        </Text>
        {d.projects.map((p) => (
          <ProjectRow key={p.id} p={p} inventory={d.inventory[p.id]} />
        ))}
      </View>

      {d.previousProjects.length > 0 && (
        <View className="gap-2 px-4">
          <Text className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            {`Earlier projects, as declared (${d.previousProjects.length})`}
          </Text>
          {d.previousProjects.map((p, i) => (
            <PreviousRow key={`${p.name}-${i}`} p={p} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

/** Every figure says how many projects it is based on: 3 of 3 is not 30 of 30. */
function TrackRecord({ r }: { r: DeveloperRecord }) {
  return (
    <Card title="Track record">
      <View className="flex-row flex-wrap gap-2">
        <Stat label="RERA projects" value={String(r.projects)} />
        <Stat label="Units sold" value={r.withInventory ? `${r.booked.toLocaleString("en-IN")} / ${r.units.toLocaleString("en-IN")}` : "—"} />
        <Stat label="Completed" value={r.withProgress ? `${r.completed} of ${r.withProgress}` : "—"} />
        <Stat label="Past deadline" value={r.withProgress ? `${r.late} of ${r.withProgress}` : "—"} />
      </View>
      {r.withDeadline > 0 && (
        <Row
          label="Deadline extended"
          value={`${r.extended} of ${r.withDeadline}${r.avgExtensionMonths != null ? ` · avg ${r.avgExtensionMonths} mo` : ""}`}
        />
      )}
      {r.withFilings > 0 && <Row label="Quarterly filings overdue" value={`${r.overdue} of ${r.withFilings} projects`} />}
      {r.previous.withCases > 0 && (
        <Badge tone="warn">{`${r.previous.withCases} earlier project${r.previous.withCases === 1 ? "" : "s"} with court cases pending`}</Badge>
      )}
    </Card>
  );
}

function PreviousRow({ p }: { p: PreviousProject }) {
  const body = (
    <View className="gap-1 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
      <Text className={p.projectId ? "font-medium text-blue-600" : "font-medium text-neutral-900 dark:text-neutral-100"}>
        {p.name}
      </Text>
      <Text className="text-xs text-neutral-500">
        {[p.status, p.district, p.monthsDelayed ? `${p.monthsDelayed} months delayed` : null].filter(Boolean).join(" · ") || "—"}
      </Text>
      <View className="flex-row flex-wrap gap-1.5">
        {p.casesPending && <Badge tone="warn">Court cases pending</Badge>}
        {p.paymentPending && <Badge tone="warn">Payment dues</Badge>}
      </View>
      {p.completionCertUid && (
        <Pressable onPress={() => WebBrowser.openBrowserAsync(gujreraFileUrl(p.completionCertUid!))} accessibilityRole="link" className="min-h-11 justify-center">
          <Text className="text-sm text-blue-600">Completion certificate</Text>
        </Pressable>
      )}
    </View>
  );
  return p.projectId ? (
    <Link href={{ pathname: "/project/[id]", params: { id: p.projectId } }} asChild>
      <Pressable>{body}</Pressable>
    </Link>
  ) : (
    body
  );
}
