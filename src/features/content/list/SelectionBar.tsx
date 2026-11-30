import { Power, PowerOff, RefreshCw, Trash2, Upload } from "lucide-react";
import { useT } from "@/i18n";
import type { ContentItem, ContentKind } from "@/lib/types";
import { BarButton, SelectionDock } from "@/components/SelectionDock";
import { SelectionOrgButton } from "../organize/SelectionOrgButton";

interface Props {
  id: string;
  count: number;
  selItems: ContentItem[];
  selUpdates: ContentItem[];
  updatesRunning: boolean;
  setEnabled: (items: ContentItem[], enabled: boolean) => void;
  update: (items: ContentItem[]) => void;
  remove: (items: ContentItem[]) => void;
  clear: () => void;
}

export function SelectionBar({ id, count, selItems, selUpdates, updatesRunning, setEnabled, update, remove, clear }: Props) {
  const t = useT();
  return (
    <SelectionDock label={t("content.selected", { n: count })} clearLabel={t("content.clear_selection")} onClear={clear}>
      <BarButton icon={<Power size={14} />} onClick={() => setEnabled(selItems, true)} disabled={!selItems.some((c) => !c.enabled)}>
        {t("content.menu.enable")}
      </BarButton>
      <BarButton icon={<PowerOff size={14} />} onClick={() => setEnabled(selItems, false)} disabled={!selItems.some((c) => c.enabled)}>
        {t("content.menu.disable")}
      </BarButton>
      <BarButton icon={<RefreshCw size={14} />} onClick={() => update(selUpdates)} disabled={!selUpdates.length || updatesRunning}>
        {t("common.update")}
        {selUpdates.length > 0 && ` (${selUpdates.length})`}
      </BarButton>
      <SelectionOrgButton instanceId={id} items={selItems} />
      <BarButton icon={<Trash2 size={14} />} onClick={() => remove(selItems)} danger>
        {t("common.remove")}
      </BarButton>
    </SelectionDock>
  );
}

export function DropOverlay({ dropKinds, zipKind, name }: { dropKinds: ContentKind[]; zipKind: ContentKind; name: string }) {
  const t = useT();
  return (
    <div className="pointer-events-none absolute inset-2 z-20 flex flex-col items-center justify-center gap-2.5 border-2 border-dashed border-accent bg-black/80 animate-fade-in">
      <Upload size={26} className="text-accent" />
      <div className="text-[16px] font-semibold text-text">{t("ipage.ct.drop")}</div>
      <div className="text-[13px] text-muted">
        {dropKinds.map((k) => t(`content.kind.${k === "resourcepack" || k === "shader" ? zipKind : k}`)).filter((x, i, a) => a.indexOf(x) === i).join(" · ")} · {name}
      </div>
    </div>
  );
}
