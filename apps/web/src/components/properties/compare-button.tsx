"use client";
import { Button } from "@niveshghar/ui/components/button";
import { GitCompareIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { setCompareList, useCompareList } from "./compare-list";
import { MAX_COMPARED } from "./constants";

/** Adds a project to the comparison, or takes it out. Works without logging in. */
export default function CompareButton({ projectId, className }: { projectId: number; className?: string }) {
  const router = useRouter();
  const list = useCompareList();
  const added = list.includes(projectId);
  const open = { label: "Compare", onClick: () => router.push("/compare") };

  const toggle = () => {
    if (added) {
      setCompareList(list.filter((id) => id !== projectId));
      return;
    }
    if (list.length >= MAX_COMPARED) {
      toast(`You can compare up to ${MAX_COMPARED} projects`, {
        description: "Remove one from the comparison first.",
        action: open,
      });
      return;
    }
    const next = [...list, projectId];
    setCompareList(next);
    toast.success(next.length === 1 ? "Added to compare. Add one more to compare them." : `${next.length} projects to compare`, {
      action: next.length > 1 ? open : undefined,
    });
  };

  const label = added ? "Remove from compare" : "Add to compare";
  return (
    <Button
      variant={added ? "secondary" : "outline"}
      size="sm"
      className={className}
      aria-label={label}
      aria-pressed={added}
      title={label}
      onClick={toggle}
    >
      <GitCompareIcon data-icon="inline-start" />
      {added ? "Comparing" : "Compare"}
    </Button>
  );
}
