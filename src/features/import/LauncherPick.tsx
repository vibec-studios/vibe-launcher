import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { ExternalLauncher } from "@/lib/types";
import { LauncherAppIcon, LauncherApps } from "@/features/home/stage/LauncherApps";
import { LauncherDetail } from "@/features/home/stage/LauncherDetail";
import { useT } from "@/i18n";
import { useBackStep } from "@/app/useBackStep";

export function LauncherPick({ onDone, actions }: { onDone: () => void; actions?: HTMLElement | null }) {
  const t = useT();
  const [open, setOpen] = useState<ExternalLauncher | null>(null);
  const [extra, setExtra] = useState<ExternalLauncher[]>([]);
  useBackStep(() => {
    if (!open) return false;
    setOpen(null);
    return true;
  });
  if (!open) return <LauncherApps className="w-full" extra={extra} onExtra={(l) => setExtra((e) => [...e.filter((x) => x.path !== l.path), l])} onOpen={setOpen} />;
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => setOpen(null)}
        aria-label={t("common.back")}
        className="flex items-center gap-2.5 self-start rounded-ctl px-1 py-1 text-[14px] font-semibold text-text transition-colors hover:text-accent"
      >
        <ArrowLeft size={15} className="text-dim" />
        <LauncherAppIcon kind={open.id} size={22} />
        {open.name}
      </button>
      <LauncherDetail className="w-full" fill actions={actions} launcher={open} onDone={onDone} />
    </div>
  );
}
