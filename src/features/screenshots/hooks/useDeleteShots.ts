import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Screenshot } from "@/lib/types";
import { confirm, toast } from "@/components/ui";
import { useT } from "@/i18n";

export function useDeleteShots() {
  const t = useT();
  const qc = useQueryClient();
  return useCallback(
    async (list: Screenshot[]) => {
      if (!list.length) return false;
      const one = list.length === 1;
      const ok = await confirm({
        title: one ? t("shots.delete.title") : t("shots.delete_n.title", { n: list.length }),
        text: one ? list[0].file_name : t("shots.delete_n.text"),
        confirmLabel: t("common.delete"),
        danger: true,
      });
      if (!ok) return false;
      const res = await Promise.allSettled(list.map((s) => api.screenshotDelete(s.path)));
      const gone = new Set(list.filter((_, n) => res[n].status === "fulfilled").map((s) => s.path));
      qc.setQueryData<Screenshot[]>(["screenshots", "all"], (l) => l?.filter((x) => !gone.has(x.path)));
      qc.invalidateQueries({ queryKey: ["screenshots"] });
      const failed = res.find((r): r is PromiseRejectedResult => r.status === "rejected");
      if (failed) toast.error(failed.reason, t("shots.delete_failed"));
      if (gone.size) toast.success(gone.size === 1 ? t("shots.deleted") : t("shots.deleted_n", { n: gone.size }), one ? list[0].file_name : undefined);
      return true;
    },
    [qc, t],
  );
}
