import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-brand-50 text-brand-700 ring-brand-100",
        secondary: "border-transparent bg-muted text-slate-700 ring-slate-200",
        outline: "border-border bg-background text-slate-700 ring-transparent",
        success: "border-transparent bg-emerald-50 text-emerald-700 ring-emerald-100",
        warning: "border-transparent bg-amber-50 text-amber-800 ring-amber-100",
        destructive: "border-transparent bg-rose-50 text-rose-700 ring-rose-100",
        muted: "border-transparent bg-slate-100 text-slate-600 ring-slate-200",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
