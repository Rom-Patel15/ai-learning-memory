import React, { useState } from "react";
import { cn } from "@/utils/cn";

export function Tabs({ defaultValue, children, className }) {
  const [active, setActive] = useState(defaultValue);
  return <div className={cn("w-full", className)}>{children({ active, setActive })}</div>;
}

export function TabsList({ children, className }) {
  return <div className={cn("inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1", className)}>{children}</div>;
}

export function TabsTrigger({ active, value, onSelect, children }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      className={cn(
        "rounded-lg px-4 py-2 text-sm font-semibold transition",
        active === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500",
      )}
    >
      {children}
    </button>
  );
}

export function TabsContent({ active, value, children, className }) {
  if (active !== value) return null;
  return <div className={cn("mt-4", className)}>{children}</div>;
}
