import { useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, LayoutGrid, List, Search, Upload } from "lucide-react";
import type { ExternalLauncher } from "@/lib/types";
import { Button, IconButton, cn } from "@/components/ui";
import { DEFAULT_KEYS } from "@/features/import/settingsFormat";
import { InstanceRow, JobRow } from "@/features/import/external/rows";
import { InstanceTile } from "@/features/import/external/InstanceTile";
import { runImports, useJobs } from "@/features/import/external/jobs";
import { useT } from "@/i18n";

type View = "list" | "grid";

const loadView = (): View => {
  try {
    return localStorage.getItem("vl.ext.view") === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
};

export function LauncherDetail({
  launcher,
  onDone,
  className,
  actions,
  fill,
}: {
  launcher: ExternalLauncher;
  onDone: () => void;
  className?: string;
  actions?: HTMLElement | null;
  fill?: boolean;
}) {
  const t = useT();
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(launcher.instances.filter((i) => !i.imported_as).map((i) => [i.source_path, true])),
  );
  const [versions, setVersions] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [view, setViewState] = useState<View>(loadView);
  const setView = (v: View) => {
    setViewState(v);
    try {
      localStorage.setItem("vl.ext.view", v);
    } catch {
      return;
    }
  };
  const { jobs, batch } = useJobs();
  const keys = new Set(launcher.instances.map((i) => i.source_path));
  const mine = batch.filter((k) => keys.has(k));
  const busy = mine.some((k) => jobs[k]?.status === "queued" || jobs[k]?.status === "running");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? launcher.instances.filter((i) => i.name.toLowerCase().includes(q) || i.mc_version.includes(q)) : launcher.instances;
  }, [launcher, query]);
  const chosen = launcher.instances.filter((i) => selected[i.source_path] && (i.mc_version || (versions[i.source_path] ?? "").trim()));
  const listH = fill ? "max-h-[min(52vh,560px)]" : "max-h-[300px]";
  const place = (node: ReactNode) => (actions ? createPortal(node, actions) : node);

  const start = () => {
    void runImports(
      chosen.map((i) => ({ launcher: launcher.id, inst: i, mcVersion: i.mc_version ? null : versions[i.source_path]?.trim() || null })),
      DEFAULT_KEYS,
    );
  };

  if (mine.length)
    return (
      <div className={cn("flex w-[520px] max-w-full flex-col gap-3", className)}>
        <div className={cn("scroll flex flex-col gap-1.5", listH)}>
          {mine.map((k) => (
            <JobRow key={k} job={jobs[k]} />
          ))}
        </div>
        {place(
          <Button
            variant="primary"
            className={actions ? undefined : "self-end"}
            icon={<Check size={14} />}
            disabled={busy}
            onClick={() => {
              useJobs.setState({ batch: [] });
              onDone();
            }}
          >
            {t("ext.finish")}
          </Button>,
        )}
      </div>
    );

  const toggle = (k: string) => setSelected((s) => ({ ...s, [k]: !s[k] }));
  const setVersion = (k: string, v: string) => setVersions((s) => ({ ...s, [k]: v }));

  return (
    <div className={cn("flex w-[520px] max-w-full flex-col gap-2.5", className)}>
      <div className="flex items-center gap-2">
        <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-ctl bg-surface2 px-3 shadow-[inset_0_0_0_1px_var(--line-1)] focus-within:shadow-[inset_0_0_0_1px_var(--ui-accent)]">
          <Search size={14} className="shrink-0 text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("ext.search")} className="min-w-0 flex-1 bg-transparent text-[13px] text-text outline-none placeholder:text-dim" />
        </label>
        <div className="flex shrink-0 items-center gap-0.5 rounded-ctl bg-field p-0.5">
          <IconButton label={t("instances.view.list")} tip size="sm" variant="ghost" active={view === "list"} onClick={() => setView("list")}>
            <List size={15} />
          </IconButton>
          <IconButton label={t("instances.view.grid")} tip size="sm" variant="ghost" active={view === "grid"} onClick={() => setView("grid")}>
            <LayoutGrid size={15} />
          </IconButton>
        </div>
      </div>
      <div className={cn("scroll -mx-1 px-1", listH, view === "grid" ? "grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] content-start gap-2" : "flex flex-col gap-1")}>
        {shown.map((i) =>
          view === "grid" ? (
            <InstanceTile
              key={i.source_path}
              inst={i}
              selected={!!selected[i.source_path]}
              onToggle={() => toggle(i.source_path)}
              version={versions[i.source_path] ?? ""}
              onVersion={(v) => setVersion(i.source_path, v)}
            />
          ) : (
            <InstanceRow
              key={i.source_path}
              inst={i}
              selected={!!selected[i.source_path]}
              onToggle={() => toggle(i.source_path)}
              version={versions[i.source_path] ?? ""}
              onVersion={(v) => setVersion(i.source_path, v)}
              keys={DEFAULT_KEYS}
            />
          ),
        )}
      </div>
      {place(
        <Button variant="primary" className={actions ? undefined : "self-end"} icon={<Upload size={14} />} disabled={!chosen.length} onClick={start}>
          {chosen.length === 0 ? t("import.start") : chosen.length === 1 ? t("ext.import_1") : t("ext.import_n", { n: chosen.length })}
        </Button>,
      )}
    </div>
  );
}
