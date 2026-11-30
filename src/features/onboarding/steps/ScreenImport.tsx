import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { ExternalLauncher } from "@/lib/types";
import { Button } from "@/components/ui";
import { LauncherApps, LauncherAppIcon } from "@/features/home/stage/LauncherApps";
import { LauncherDetail } from "@/features/home/stage/LauncherDetail";
import { useT } from "@/i18n";
import { Title } from "./Compact";

export function ScreenImport({ onDone }: { onDone: () => void }) {
  const t = useT();
  const [open, setOpen] = useState<ExternalLauncher | null>(null);
  const [extra, setExtra] = useState<ExternalLauncher[]>([]);
  return (
    <div className="flex h-full flex-col gap-4 p-7">
      <div className="flex items-center gap-3">
        {open && (
          <button onClick={() => setOpen(null)} aria-label={t("common.back")} className="grid h-8 w-8 place-items-center rounded-ctl text-muted hover:bg-white/10 hover:text-text">
            <ArrowLeft size={16} />
          </button>
        )}
        {open && <LauncherAppIcon kind={open.id} size={26} />}
        <Title>{open ? open.name : t("onb2.import.title")}</Title>
      </div>
      <div className="min-h-0 flex-1">
        {open ? (
          <LauncherDetail launcher={open} onDone={onDone} />
        ) : (
          <LauncherApps extra={extra} onExtra={(l) => setExtra((e) => [...e.filter((x) => x.path !== l.path), l])} onOpen={setOpen} />
        )}
      </div>
      {!open && (
        <div className="flex justify-end">
          <Button variant="primary" icon={<ArrowRight size={15} />} onClick={onDone}>
            {t("onb.next")}
          </Button>
        </div>
      )}
    </div>
  );
}
