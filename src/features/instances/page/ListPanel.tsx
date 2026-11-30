import type { ReactNode } from "react";
import { cn } from "@/components/ui";

export const box = "relative mx-6 mb-6 min-h-0 flex-1 overflow-hidden rounded-card border border-line bg-panel";

export const toolRow = "flex shrink-0 items-center gap-2 px-4 py-3";

export const listRow =
  "group flex h-[50px] shrink-0 items-center gap-3 border-t border-line px-4 transition-colors duration-100 first:border-t-0 hover:bg-white/[.025] data-[state=open]:bg-white/[.04]";

export function ListPanel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("scroll flex min-h-0 shrink flex-col border-t border-line", className)}>{children}</div>;
}
