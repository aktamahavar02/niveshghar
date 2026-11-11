"use client";
import { type HealthCheck, type HealthState, healthSummary, projectHealth } from "@niveshghar/api/rera/health";
import type { ProjectBasic, ProjectDetail } from "@niveshghar/api/rera/types";
import { Button } from "@niveshghar/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@niveshghar/ui/components/card";
import { cn } from "@niveshghar/ui/lib/utils";
import { CircleAlertIcon, CircleCheckIcon, CircleHelpIcon, LockIcon, TriangleAlertIcon } from "lucide-react";

const LOOK: Record<HealthState, { icon: typeof CircleCheckIcon; tone: string; word: string }> = {
  ok: { icon: CircleCheckIcon, tone: "text-success", word: "Good" },
  warn: { icon: TriangleAlertIcon, tone: "text-warning", word: "Look closer" },
  bad: { icon: CircleAlertIcon, tone: "text-destructive", word: "Problem" },
  unknown: { icon: CircleHelpIcon, tone: "text-muted-foreground", word: "Not known" },
  locked: { icon: LockIcon, tone: "text-muted-foreground", word: "Login needed" },
};

const TAB_NAME = { progress: "Progress", promoters: "Promoters" } as const;

function summaryLine(checks: HealthCheck[]): string {
  const s = healthSummary(checks);
  const parts = [
    s.bad > 0 && `${s.bad} problem${s.bad === 1 ? "" : "s"}`,
    s.warn > 0 && `${s.warn} to look closer at`,
    s.ok > 0 && `${s.ok} good`,
    s.unknown + s.locked > 0 && `${s.unknown + s.locked} not known`,
  ].filter(Boolean);
  return parts.join(" · ");
}

/**
 * The checks a buyer would make, each with what was found. Worked out from RERA filings, which the promoter
 * files itself, so a pass is not a guarantee.
 */
export default function HealthCard({
  basic,
  detail,
  locked,
  onOpenTab,
  className,
}: {
  basic: ProjectBasic;
  detail: ProjectDetail | null | undefined;
  locked: boolean;
  onOpenTab: (tab: NonNullable<HealthCheck["tab"]>) => void;
  className?: string;
}) {
  const checks = projectHealth(basic, detail, locked);
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Health checks</CardTitle>
        <CardDescription>{summaryLine(checks)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <ul className="flex flex-col divide-y">
          {checks.map((c) => {
            const { icon: Icon, tone, word } = LOOK[c.state];
            return (
              <li key={c.key} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
                <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone)} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="text-sm font-medium">
                    {c.label}
                    <span className={cn("ml-2 text-xs font-normal", tone)}>{word}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">{c.text}</p>
                </div>
                {c.tab && (
                  <Button
                    variant="link"
                    size="xs"
                    className="h-auto shrink-0 p-0 max-md:min-h-10"
                    aria-label={`${c.label}: see ${TAB_NAME[c.tab]}`}
                    onClick={() => onOpenTab(c.tab!)}
                  >
                    See {TAB_NAME[c.tab]}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted-foreground">
          Based on what the promoter filed with GujRERA. Not legal or financial advice.
        </p>
      </CardContent>
    </Card>
  );
}
