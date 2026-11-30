import { CheckCheck, Copy, FolderOpen, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import type { Screenshot } from "@/lib/types";
import { toast } from "@/components/ui";
import { BarButton, SelectionDock } from "@/components/SelectionDock";
import { useT } from "@/i18n";
import { copyShot } from "./ShotTile";

export function ShotsSelectionBar({
  items,
  total,
  onSelectAll,
  onDelete,
  onClear,
}: {
  items: Screenshot[];
  total: number;
  onSelectAll: () => void;
  onDelete: (items: Screenshot[]) => void;
  onClear: () => void;
}) {
  const t = useT();
  const one = items.length === 1 ? items[0] : null;
  return (
    <SelectionDock label={t("content.selected", { n: items.length })} clearLabel={t("content.clear_selection")} onClear={onClear}>
      <BarButton icon={<CheckCheck size={14} />} onClick={onSelectAll} disabled={items.length >= total}>
        {t("common.select_all")}
      </BarButton>
      {one && (
        <>
          <BarButton icon={<Copy size={14} />} onClick={() => copyShot(one)}>
            {t("shots.copy")}
          </BarButton>
          <BarButton icon={<FolderOpen size={14} />} onClick={() => api.screenshotOpenFolder(one.path).catch((e) => toast.error(e))}>
            {t("shots.show_in_folder")}
          </BarButton>
        </>
      )}
      <BarButton icon={<Trash2 size={14} />} onClick={() => onDelete(items)} danger>
        {t("common.delete")}
      </BarButton>
    </SelectionDock>
  );
}
