import { Cloud, CloudOff } from "lucide-react";
import { Button, SettingsCard, cn } from "@/components/ui";
import { openSettings } from "@/features/settings/store";
import { useVibe } from "@/lib/vibe";
import { useT } from "@/i18n";
import { closeInstanceSettings } from "../store";
import type { TabProps } from "./types";

// ------------------------------------------------------------------ Vibe

export function VibeTab(_: TabProps) {
  const t = useT();
  const vibe = useVibe();
  return (
    <>
      <SettingsCard title={t("isd.section.vibe_services")}>
        <div className="flex items-center gap-4 px-4 py-4">
          <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-card", vibe.hosting ? "bg-ok/10 text-ok" : "bg-warn/10 text-warn")}>
            {vibe.hosting ? <Cloud size={22} /> : <CloudOff size={22} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-semibold text-text">{t("isd.vibe.relay")}</span>
              <span className={cn("flex items-center gap-1.5 text-[12.5px] font-semibold", vibe.hosting ? "text-ok" : "text-warn")}>
                <span className={cn("h-1.5 w-1.5 rounded-dot", vibe.hosting ? "bg-ok" : "bg-warn")} />
                {vibe.hosting ? t("isd.vibe.relay.on") : t("isd.vibe.relay.off")}
              </span>
            </div>
            <p className="mt-0.5 text-[13px] leading-snug text-muted">{t("isd.vibe.relay.desc")}</p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              closeInstanceSettings();
              openSettings("vibe");
            }}
          >
            {t("isd.vibe.settings")}
          </Button>
        </div>
      </SettingsCard>
    </>
  );
}
