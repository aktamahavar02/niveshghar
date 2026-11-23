"use client";
import { Button } from "@niveshghar/ui/components/button";
import { cn } from "@niveshghar/ui/lib/utils";

/**
 * What a failed load says, with a way to try again. `message` says what failed in plain words; the raw error is
 * not shown, since it rarely helps a visitor. `retrying` disables the button while the new attempt runs.
 */
export function LoadError({
  message,
  onRetry,
  retrying = false,
  retryLabel = "Retry",
  className,
}: {
  message: string;
  onRetry: () => void;
  retrying?: boolean;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div role="alert" className={cn("flex flex-wrap items-center gap-2 text-sm text-muted-foreground", className)}>
      <span>{message}</span>
      <Button variant="outline" size="sm" className="max-md:h-10" disabled={retrying} onClick={onRetry}>
        {retrying ? "Retrying…" : retryLabel}
      </Button>
    </div>
  );
}
