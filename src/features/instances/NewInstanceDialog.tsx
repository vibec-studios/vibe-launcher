import { useEffect, useState } from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Tabs, cn } from "@/components/ui";
import { restoreNewInstanceFocus } from "@/components/instance/actions";
import { NewBedrockTab } from "@/features/bedrock/NewBedrockTab";
import { useT } from "@/i18n";
import { CustomTab } from "./new/CustomTab";

export { AccentPicker, GroupField, GroupInput, suggestName } from "./new/fields";
export { IconPicker } from "./new/IconPicker";

type Tab = "custom" | "bedrock";

// ------------------------------------------------------------------ Dialog

export function NewInstanceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useT();
  const [tab, setTab] = useState<Tab>("custom");
  const [busy, setBusy] = useState(false);
  // Beim Öffnen zurücksetzen (Inhalte werden ohnehin neu gemountet)
  useEffect(() => {
    if (open) {
      setTab("custom");
      setBusy(false);
    }
  }, [open]);
  const close = () => onOpenChange(false);
  const tabs: { value: Tab; label: string }[] = [
    { value: "custom", label: t("newinst.tab.custom") },
    { value: "bedrock", label: t("bedrock.newinst.tab") },
  ];

  return (
    <D.Root open={open} onOpenChange={(o) => (!busy || o) && onOpenChange(o)}>
      <D.Portal>
        <D.Overlay className="vl-overlay fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-fade-in" />
        <D.Content
          onEscapeKeyDown={(e) => busy && e.preventDefault()}
          onPointerDownOutside={(e) => busy && e.preventDefault()}
          onInteractOutside={(e) => busy && e.preventDefault()}
          onCloseAutoFocus={restoreNewInstanceFocus}
          aria-describedby={undefined}
          className={cn(
            "fixed left-1/2 top-1/2 z-50 flex -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden",
            "h-[min(660px,calc(100%-48px))] w-[960px] max-w-[calc(100%-48px)]",
            "vl-dialog rounded-panel bg-overlay shadow-e3 data-[state=open]:animate-pop-in",
          )}
          // Auswahl und Hauptaktion in der globalen Akzentfarbe; die Instanzfarbe gehört nur dem Icon
          style={{ "--accent": "var(--ui-accent)", "--on-accent": "var(--ui-on-accent)" } as React.CSSProperties}
        >
          <header className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2 border-b border-line px-6 py-3">
            <D.Title className="text-title text-text">{t("newinst.title")}</D.Title>
            <div inert={busy} className={cn("min-w-0 flex-1", busy && "opacity-50")}>
              <Tabs<Tab> value={tab} onChange={setTab} items={tabs} className="h-9" />
            </div>
            {!busy && (
              <D.Close aria-label={t("common.close")} className="grid h-8 w-8 place-items-center rounded-ctl text-dim transition-colors hover:bg-white/[.07] hover:text-text">
                <X size={18} />
              </D.Close>
            )}
          </header>
          {tab === "custom" ? <CustomTab onDone={close} onBusy={setBusy} /> : <NewBedrockTab onDone={close} onBusy={setBusy} />}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
