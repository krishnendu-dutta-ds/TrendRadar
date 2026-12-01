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
  return (
    <Badge variant="outline" className={cn("gap-1.5 border-0 ring-1 ring-inset", meta.tone, className)}>
      {withDot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {meta.label}
    </Badge>
  );
}
