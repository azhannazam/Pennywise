import Link from "next/link";
import { cn } from "@/lib/utils";
import React from "react";
import { Button } from "@/components/ui/button";

/*
 * Shared building blocks so every page looks the same:
 * - PageHeader: the page title, a one-line description and optional actions.
 * - Panel: the standard card for a section (rounded, thin border, same padding).
 * - tableStyles: the same look for every data table.
 * Spacing around the page comes from the (root) layout, not from each page.
 */

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={cn(
        "min-w-0 rounded-xl border bg-card p-4 text-card-foreground shadow-sm sm:p-6",
        className
      )}
    >
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="text-base font-semibold text-foreground sm:text-lg">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/** Same look for every data table. Wrap the <table> in `tableStyles.wrapper`. */
export const tableStyles = {
  wrapper: "overflow-x-auto rounded-lg border",
  table: "w-full text-left text-sm text-foreground/90",
  head: "bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground",
  th: "px-3 py-3 font-medium sm:px-4",
  row: "border-t transition-colors hover:bg-muted/40",
  td: "px-3 py-3 sm:px-4",
  empty: "px-4 py-8 text-center text-muted-foreground",
};

/** Small figure tile used for totals (budget, spent, remaining...). */
export function Stat({
  label,
  value,
  tone = "default",
  icon,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  tone?: "default" | "good" | "bad";
  icon?: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border bg-card p-4 shadow-sm sm:p-5">
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        {icon}
        {label}
      </p>
      <p
        className={cn(
          "mt-1 truncate text-2xl font-bold tracking-tight sm:text-3xl",
          tone === "good" && "text-green-500",
          tone === "bad" && "text-red-500"
        )}
      >
        {value}
      </p>
    </div>
  );
}

/** Previous / Next with "Page X of Y", the same on every list. */
export function Pager({
  page,
  totalPages,
  onPrev,
  onNext,
  className,
}: {
  page: number;
  totalPages: number;
  onPrev: () => void;
  onNext: () => void;
  className?: string;
}) {
  return (
    <div className={cn("mt-4 flex items-center justify-between gap-3", className)}>
      <p className="text-sm text-muted-foreground">
        Page <span className="font-medium text-foreground">{page}</span> of{" "}
        <span className="font-medium text-foreground">{Math.max(totalPages, 1)}</span>
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={onPrev}>
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={onNext}>
          Next
        </Button>
      </div>
    </div>
  );
}

/**
 * Shown where a chart or list has nothing to show yet, with an optional link to the
 * page where the user can add the missing data.
 */
export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  className,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center",
        className
      )}
    >
      <p className="font-medium text-foreground">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="mt-2 inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

/** Placeholder with the same height as a chart, shown while its data loads. */
export function ChartSkeleton({ height = 300 }: { height?: number }) {
  return (
    <div className="flex items-end gap-2 px-2" style={{ height }} role="status" aria-label="Loading chart">
      {[45, 70, 30, 85, 55, 65, 40, 75].map((h, i) => (
        <div key={i} className="flex-1 animate-pulse rounded-t-md bg-muted" style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}
