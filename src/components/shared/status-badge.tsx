import { Clock3 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { STATUS_META } from "@/lib/trend-analysis";
import type { TrendStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export function StatusBadge({
  status,
  className,
  withDot = true,
}: {
  status: TrendStatus;
  className?: string;
  withDot?: boolean;
}) {
  const meta = STATUS_META[status] ?? STATUS_META.insufficient_data;
  // Not a classification yet: a dashed, icon-led chip reads as "pending",
  // not as another trend state next to Rising or Stable.
  const pending = status === "insufficient_data";
  return (
    <Badge
      variant="outline"
      title={meta.description}
      className={cn(
        "gap-1.5 whitespace-nowrap border-0 ring-1 ring-inset",
        meta.tone,
        pending && "border border-dashed border-slate-300 bg-transparent text-slate-500 ring-0",
        className,
      )}
    >
      {withDot &&
        (pending ? (
          <Clock3 className="h-3 w-3 opacity-60" />
        ) : (
          <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
        ))}
      {meta.label}
    </Badge>
  );
}
