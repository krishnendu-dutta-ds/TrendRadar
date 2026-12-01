"use client";

import { Toaster as SonnerToaster, toast } from "sonner";

function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      theme="light"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "group rounded-xl border border-border bg-white text-slate-900 shadow-soft text-sm",
          description: "text-slate-500",
          actionButton: "bg-primary text-primary-foreground",
          cancelButton: "bg-muted text-muted-foreground",
        },
      }}
    />
  );
}

export { Toaster, toast };
