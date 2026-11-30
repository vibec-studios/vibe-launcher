import { useQuery } from "@tanstack/react-query";
import { getVersion } from "@tauri-apps/api/app";
import { cn } from "@/components/ui";

export function SkyVersion({ show }: { show: boolean }) {
  const version = useQuery({ queryKey: ["app-version"], queryFn: () => getVersion(), staleTime: Infinity }).data;
  if (!version) return null;
  return (
    <span
      className={cn(
        "vl-sky-version pointer-events-none absolute right-6 top-[calc(var(--titlebar-h)+1.5rem)] font-display text-[12px] tracking-[0.08em] text-white/80 transition-opacity",
        show ? "opacity-100 delay-700 duration-1000" : "opacity-0 duration-200",
      )}
    >
      v{version}
    </span>
  );
}
