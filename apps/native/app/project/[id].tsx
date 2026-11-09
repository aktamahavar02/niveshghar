import type { ProjectBasic, ProjectDetail } from "@niveshghar/api/rera/types";
import { useQuery } from "@tanstack/react-query";
import { Link, Stack, useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";

import { SaveButton } from "@/components/save-button";
import { Badge, Button, Card, Loading, Message, Progress, Row, Stat } from "@/components/ui";
import { colorFor, gujreraFileUrl, formatAsOf, inrCompact, priceRange, pricePerSqft, soldPercent, formatArea } from "@niveshghar/api/rera/format";
import { useDetail } from "@/lib/use-detail";
import { trpc } from "@/utils/trpc";

const DOCS_SHOWN = 10;

export default function ProjectScreen() {
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const id = Number(raw);
  const basic = useQuery({ ...trpc.rera.basic.queryOptions({ id }), enabled: Number.isInteger(id) && id > 0 });

  return (
    <>
      <Stack.Screen
        options={{
          title: basic.data?.project.name ?? "",
          headerRight: () => (Number.isInteger(id) ? <SaveButton projectId={id} /> : null),
        }}
      />
      {basic.isPending ? (
        <Loading />
      ) : basic.isError ? (
        <Message
          title={basic.error.data?.code === "NOT_FOUND" ? "Project not found" : "Could not load project"}
          body={basic.error.message}
          action={<Button onPress={() => basic.refetch()}>Try again</Button>}
        />
      ) : (
        <ScrollView
          className="flex-1 bg-neutral-50 dark:bg-neutral-950"
          contentContainerClassName="gap-4 pb-10"
          contentInsetAdjustmentBehavior="automatic"
        >
          <Overview b={basic.data} />
          <View className="gap-4 px-4">
            <FullDetail id={id} />
          </View>
        </ScrollView>
      )}
    </>
  );
}

function Overview({ b }: { b: ProjectBasic }) {
  const p = b.project;
  const price = priceRange(p);
  const rate = pricePerSqft(p);
  const sold = soldPercent(b.inventory);
  // GujRERA's file server sometimes has no file for a listed id: drop the empty box instead of showing it.
  const [photoFailed, setPhotoFailed] = useState(false);
  return (
    <View className="gap-4">
      {b.coverUid && !photoFailed && (
        <Image
          source={{ uri: gujreraFileUrl(b.coverUid) }}
          className="h-52 w-full bg-neutral-200 dark:bg-neutral-800"
          resizeMode="cover"
          onError={() => setPhotoFailed(true)}
          accessibilityIgnoresInvertColors
          accessible={false}
        />
      )}
      <View className="gap-2 px-4">
        <Text className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">{p.name}</Text>
        {b.promoterId ? (
          <Link href={{ pathname: "/developer/[id]", params: { id: b.promoterId } }} asChild>
            <Pressable hitSlop={6} className="self-start py-1">
              <Text className="text-[15px] font-medium text-blue-600">{p.promoter ?? "Developer profile"} ›</Text>
            </Pressable>
          </Link>
        ) : (
          <Text className="text-[15px] text-neutral-600 dark:text-neutral-400">{p.promoter ?? "Promoter not listed"}</Text>
        )}
        {p.address && <Text className="text-sm text-neutral-600 dark:text-neutral-400">{p.address}</Text>}
        <View className="flex-row flex-wrap items-center gap-1.5">
          <View className="flex-row items-center gap-1.5 rounded-md border border-neutral-200 px-2 py-0.5 dark:border-neutral-800">
            <View className="size-2 rounded-full" style={{ backgroundColor: colorFor(p.projectType) }} />
            <Text className="text-xs text-neutral-700 dark:text-neutral-300">{p.projectType ?? "Other"}</Text>
          </View>
          <Badge>{b.regNo}</Badge>
        </View>
      </View>

      <View className="flex-row flex-wrap gap-2 px-4">
        <Stat label="Price" value={price ?? "n/a"} />
        <Stat label="Est. ₹/sq ft" value={rate != null ? `₹${rate.toLocaleString("en-IN")}` : "—"} />
        <Stat
          label="Units sold"
          value={b.inventory && sold != null ? `${sold}% · ${b.inventory.booked}/${b.inventory.total}` : "—"}
        />
        <Stat
          label={b.possession?.extended ? "Possession (extended)" : "Possession"}
          value={formatAsOf(b.possession?.date)}
        />
      </View>

      {b.progress?.overall != null && (
        <View className="gap-1.5 px-4">
          <View className="flex-row justify-between">
            <Text className="text-sm text-neutral-600 dark:text-neutral-400">Construction progress</Text>
            <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{Math.round(b.progress.overall)}%</Text>
          </View>
          <Progress value={b.progress.overall} />
          {b.progress.timeElapsed != null && (
            <Text className="text-xs text-neutral-500">{`${Math.round(b.progress.timeElapsed)}% of the RERA timeline has passed`}</Text>
          )}
        </View>
      )}

      {b.description && (
        <Text className="px-4 text-sm leading-5 text-neutral-700 dark:text-neutral-300" numberOfLines={6}>
          {b.description}
        </Text>
      )}
    </View>
  );
}

/** Everything behind sign-in: same rule as the website. */
function FullDetail({ id }: { id: number }) {
  const router = useRouter();
  const state = useDetail(id);

  if (state.auth === "pending") return <ActivityIndicator className="py-6" />;
  if (state.auth === "signed-out")
    return (
      <Card title="Sign in to see more">
        <Text className="text-sm text-neutral-600 dark:text-neutral-400">
          Stage-wise progress, RERA compliance, promoter, documents and unit-wise booking are available after you sign in.
        </Text>
        <Button onPress={() => router.navigate("/profile")}>Sign in</Button>
      </Card>
    );
  if (state.detail === undefined)
    return (
      <View className="items-center gap-2 py-6">
        <ActivityIndicator />
        {state.refreshing && <Text className="text-xs text-neutral-500">Getting the latest from GujRERA…</Text>}
      </View>
    );
  if (state.detail === null)
    return (
      <Card title="Details not available">
        <Text className="text-sm text-neutral-600 dark:text-neutral-400">
          GujRERA could not be reached for this project. Check your connection and try again.
        </Text>
        <Button variant="outline" onPress={state.retry}>
          Try again
        </Button>
      </Card>
    );

  const d = state.detail;
  return (
    <>
      {state.refreshing && (
        <Text className="text-xs text-neutral-500">Updating from GujRERA… showing the saved copy meanwhile.</Text>
      )}
      <Summary d={d} />
      <Construction d={d} />
      <Compliance d={d} />
      <Promoter d={d} />
      <LandRecords d={d} />
      <Documents d={d} />
      <Text className="text-center text-xs text-neutral-500">
        {`From GujRERA, fetched ${formatAsOf(d.fetchedAt)}${state.refreshFailed ? " · latest refresh failed" : ""}`}
      </Text>
    </>
  );
}

function Summary({ d }: { d: ProjectDetail }) {
  return (
    <Card title="Summary">
      <Row label="Status" value={d.status ?? "—"} />
      <Row label="RERA approved" value={formatAsOf(d.approvedDate)} />
      <Row label="Start" value={formatAsOf(d.start)} />
      <Row label="Completion" value={formatAsOf(d.end)} />
      {d.extendedEnd && <Row label="Extended to" value={formatAsOf(d.extendedEnd)} />}
      <Row label="Land area" value={formatArea(d.land.total, "sqft")} />
      <Row label="Total project cost" value={inrCompact(d.cost.total)} />
      {d.blockCount != null && <Row label="Blocks" value={String(d.blockCount)} />}
      {d.coveredParking != null && <Row label="Covered parking" value={String(d.coveredParking)} />}
    </Card>
  );
}

function Construction({ d }: { d: ProjectDetail }) {
  if (!d.blocks.length) return null;
  return (
    <Card title="Construction">
      {d.blocks.map((b) => (
        <View key={b.name} className="gap-2 border-t border-neutral-100 pt-3 first:border-t-0 first:pt-0 dark:border-neutral-800">
          <View className="flex-row justify-between">
            <Text className="font-medium text-neutral-900 dark:text-neutral-100">{b.name}</Text>
            <Text className="text-sm text-neutral-600 dark:text-neutral-400">{b.progress != null ? `${Math.round(b.progress)}%` : "—"}</Text>
          </View>
          {b.progress != null && <Progress value={b.progress} />}
          <Text className="text-xs text-neutral-500">
            {[
              b.floors != null && `${b.floors} floors`,
              b.lifts != null && `${b.lifts} lift${b.lifts === 1 ? "" : "s"}`,
              b.slabs != null && b.slabsDone != null && `${b.slabsDone} of ${b.slabs} slabs cast`,
            ]
              .filter(Boolean)
              .join(" · ") || " "}
          </Text>
          {b.stages.map((s) => (
            <View key={s.label} className="flex-row items-center gap-3">
              <Text className="flex-1 text-sm text-neutral-700 dark:text-neutral-300">{s.label}</Text>
              <View className="w-20">
                <Progress value={s.done} />
              </View>
              <Text className="w-10 text-right text-xs text-neutral-600 dark:text-neutral-400">{`${Math.round(s.done)}%`}</Text>
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}

function Compliance({ d }: { d: ProjectDetail }) {
  if (!d.quarters.length) return null;
  const count = (s: string) => d.quarters.filter((q) => q.status === s).length;
  const overdue = count("overdue");
  return (
    <Card title="Quarterly filings">
      <View className="flex-row flex-wrap gap-1.5">
        <Badge>{`${count("submitted")} submitted`}</Badge>
        {overdue > 0 && <Badge tone="warn">{`${overdue} overdue`}</Badge>}
        {count("upcoming") > 0 && <Badge>{`${count("upcoming")} upcoming`}</Badge>}
      </View>
      {d.quarters.slice(-4).reverse().map((q) => (
        <Row
          key={q.name + q.period}
          label={q.period || q.name}
          value={q.status === "submitted" ? `Filed ${formatAsOf(q.submitted)}` : q.status}
        />
      ))}
    </Card>
  );
}

function Promoter({ d }: { d: ProjectDetail }) {
  const pr = d.promoter;
  if (!pr) return null;
  const dec = pr.declared;
  const withCases = d.previous.filter((x) => x.casesPending).length;
  return (
    <Card title="Promoter">
      <Row label="Name" value={pr.name ?? "—"} />
      {pr.type && <Row label="Type" value={pr.type} />}
      {pr.signatory && <Row label="Authorised signatory" value={pr.signatory} />}
      {pr.district && <Row label="District" value={pr.district} />}
      {dec.experienceYears != null && <Row label="Experience (declared)" value={`${dec.experienceYears} years`} />}
      {d.previous.length > 0 && <Row label="Earlier projects (declared)" value={String(d.previous.length)} />}
      {withCases > 0 && (
        <Badge tone="warn">{`${withCases} earlier project${withCases === 1 ? "" : "s"} with court cases pending`}</Badge>
      )}
      <Text className="text-xs text-neutral-500">Declared facts come from the developer and are not verified by GujRERA.</Text>
    </Card>
  );
}

function LandRecords({ d }: { d: ProjectDetail }) {
  const l = d.landRecords;
  if (!l) return null;
  const rows: [string, string | null][] = [
    ["Taluka", l.taluka],
    ["Village", l.village],
    ["TP scheme", l.tpScheme],
    ["Final plot no.", l.finalPlotNo],
    ["Revenue survey no.", l.revenueSurveyNo],
    ["City survey no.", l.citySurveyNo],
  ];
  return (
    <Card title="Land records">
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <Row key={k} label={k} value={v!} />
      ))}
    </Card>
  );
}

function Documents({ d }: { d: ProjectDetail }) {
  const [all, setAll] = useState(false);
  const docs = [
    ...(d.certificateUid ? [{ label: "RERA certificate", uid: d.certificateUid }] : []),
    ...d.docs,
  ];
  if (!docs.length) return null;
  const shown = all ? docs : docs.slice(0, DOCS_SHOWN);
  return (
    <Card title="Documents">
      {shown.map((doc) => (
        <Pressable
          key={doc.uid + doc.label}
          onPress={() => WebBrowser.openBrowserAsync(gujreraFileUrl(doc.uid))}
          accessibilityRole="link"
          className="min-h-11 justify-center border-t border-neutral-100 first:border-t-0 dark:border-neutral-800"
        >
          <Text className="text-sm text-blue-600">{doc.label}</Text>
        </Pressable>
      ))}
      {docs.length > DOCS_SHOWN && (
        <Button variant="outline" onPress={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${docs.length}`}
        </Button>
      )}
    </Card>
  );
}
