import React from "react";

export default function Skeleton({ className = "h-24 w-full" }) {
  return <div className={`animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 ${className}`} />;
}
