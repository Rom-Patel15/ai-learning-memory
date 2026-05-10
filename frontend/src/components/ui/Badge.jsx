import React from "react";
import { cn } from "@/utils/cn";

export default function Badge({ className, children }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border border-[#00B7C2]/15 bg-[#00B7C2]/8 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#0f7280] dark:border-[#00B7C2]/25 dark:bg-[#00B7C2]/12 dark:text-cyan-200", className)}>
      {children}
    </span>
  );
}
