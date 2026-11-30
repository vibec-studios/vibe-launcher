// Instanz-Tab „Backups“: Snapshots (Mods/Configs/Packs) und Welt-Backups (ZIP je Welt).
// Listen aktualisieren sich über `content://changed` (Query-Keys unter ["content", id] / ["worlds", id]).
import { Fragment, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FolderOpen, Globe2, History, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { qk, useInstanceTasks } from "@/lib/queries";
import type { Instance, WorldBackup } from "@/lib/types";
import { useT } from "@/i18n";
import { Button, ErrorState, IconButton, cn, toast } from "@/components/ui";
import { HelpLink } from "@/features/help/HelpButton";
import { ListPanel, listRow, toolRow } from "@/features/instances/page/ListPanel";
import { SubNav } from "@/features/instances/page/SubNav";
import { CreateSnapshotDialog } from "./components/CreateSnapshotDialog";
import { RowSkeleton, SectionEmpty } from "./components/parts";
import { SnapshotRow } from "./components/SnapshotRow";
import { WorldBackupRow } from "./components/WorldBackupRow";

export const backupKeys = {
  snapshots: (id: string) => ["content", id, "snapshots"] as const,
  worlds: (id: string) => ["worlds", id, "backups"] as const,
};

type View = "snapshots" | "worlds";

export function BackupsTab({ instance }: { instance: Instance }) {
  const t = useT();
  const snaps = useQuery({ queryKey: backupKeys.snapshots(instance.id), queryFn: () => api.snapshotsList(instance.id) });
  const wb = useQuery({ queryKey: backupKeys.worlds(instance.id), queryFn: () => api.worldBackupsList(instance.id) });
  const worlds = useQuery({ queryKey: qk.worlds(instance.id), queryFn: () => api.worldsList(instance.id) });
  const busy = useInstanceTasks(instance.id).some((x) => x.kind === "backup");
  const [creating, setCreating] = useState(false);
  const [view, setView] = useState<View>("snapshots");

  const groups = useMemo(() => {
    const m = new Map<string, WorldBackup[]>();
    for (const b of wb.data ?? []) m.set(b.folder, [...(m.get(b.folder) ?? []), b]);
    return [...m.entries()].map(([folder, list]) => ({ folder, name: list[0].world_name, list })).sort((a, b) => b.list[0].created - a.list[0].created);
  }, [wb.data]);
  const existing = useMemo(() => new Set((worlds.data ?? []).map((w) => w.folder)), [worlds.data]);

  const openFolder = () => api.backupsOpenFolder(instance.id, view).catch((e) => toast.error(e));
  const skeleton = (
    <ListPanel>
      <RowSkeleton />
      <RowSkeleton />
    </ListPanel>
  );
  const empty = (icon: React.ReactNode, title: string, text: string) => (
    <div className="border-t border-line pt-4">
      <SectionEmpty icon={icon} title={title} text={text} />
    </div>
  );

  return (
    <div data-tour="backups-list" className="flex h-full min-h-0 flex-col">
      <div className={toolRow}>
        <SubNav<View>
          value={view}
          onChange={setView}
          items={[
            { value: "snapshots", label: t("backups.snapshots"), count: snaps.data?.length },
            { value: "worlds", label: t("backups.worlds"), count: wb.data?.length },
          ]}
        />
        <div className="flex-1" />
        <IconButton label={t("backups.open_folder")} tip variant="ghost" onClick={() => void openFolder()}>
          <FolderOpen size={16} />
        </IconButton>
        {view === "snapshots" && (
          <>
            <HelpLink guide="backups" className="h-9 w-9 rounded-ctl" />
            <Button variant="accent" data-tour="backups-create" icon={<Plus size={16} />} disabled={busy} onClick={() => setCreating(true)}>
              {t("backups.snapshot.create")}
            </Button>
          </>
        )}
      </div>

      {view === "snapshots" ? (
        snaps.isError && !snaps.data ? (
          <ErrorState error={snaps.error} onRetry={() => snaps.refetch()} />
        ) : !snaps.data ? (
          skeleton
        ) : snaps.data.length === 0 ? (
          empty(<History size={18} />, t("backups.snapshot.empty"), t("backups.snapshot.empty_text"))
        ) : (
          <ListPanel>
            {snaps.data.map((s) => (
              <SnapshotRow key={s.id} instance={instance} snap={s} busy={busy} />
            ))}
          </ListPanel>
        )
      ) : wb.isError && !wb.data ? (
        <ErrorState error={wb.error} onRetry={() => wb.refetch()} />
      ) : !wb.data ? (
        skeleton
      ) : groups.length === 0 ? (
        empty(<Globe2 size={18} />, t("backups.worlds.empty"), t("backups.worlds.empty_text"))
      ) : (
        <ListPanel>
          {groups.map((g) => (
            <Fragment key={g.folder}>
              <div className={cn(listRow, "bg-white/[.015] hover:bg-white/[.015]")} title={`saves/${g.folder}`}>
                <Globe2 size={15} className="shrink-0 text-[#5fbf4a]" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-semibold text-text">{g.name}</div>
                  <div className="truncate text-[12px] leading-tight text-dim">
                    {g.list.length === 1 ? t("backups.worlds.count_1") : t("backups.worlds.count", { n: g.list.length })}
                    {worlds.data && !existing.has(g.folder) && <span className="text-warn"> · {t("backups.world.missing")}</span>}
                  </div>
                </div>
              </div>
              {g.list.map((b) => (
                <WorldBackupRow key={b.id} instance={instance} b={b} busy={busy} />
              ))}
            </Fragment>
          ))}
        </ListPanel>
      )}
      <CreateSnapshotDialog instance={instance} open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
