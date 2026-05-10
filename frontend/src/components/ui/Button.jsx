import React from "react";
import { cn } from "@/utils/cn";

export default function Button({ className, variant = "default", size = "md", ...props }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center rounded-xl font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00B7C2]/40 disabled:cursor-not-allowed disabled:opacity-60",
        variant === "default" && "bg-[linear-gradient(135deg,#00B7C2_0%,#0f9fb0_55%,#0f172a_140%)] text-white shadow-[0_12px_28px_-14px_rgba(0,183,194,.65)] hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-14px_rgba(0,183,194,.75)]",
        variant === "outline" && "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100",
        variant === "ghost" && "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800",
        variant === "secondary" && "bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white",
        size === "md" && "h-11 px-5 text-sm",
        size === "lg" && "h-12 px-6 text-base",
        size === "sm" && "h-9 px-4 text-sm",
        className,
      )}
      {...props}
    />
  );
}
