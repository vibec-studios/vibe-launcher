import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, FileArchive, Upload } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { formatLoader } from "@/lib/format";
import { useTask, waitForTask } from "@/lib/queries";
import { Button, Input, Progress, Skeleton } from "@/components/ui";
import { ProjectIcon } from "@/components/content/ProjectIcon";
import { baseName } from "@/components/content/util";
import { finishNewInstance } from "@/components/content/install";
import { useExternalImport } from "@/features/import/ExternalImport";
import { PACK_EXTENSIONS } from "@/features/import/importStore";
import { useT } from "@/i18n";
import { usePickedInstance } from "./InstanceSwitch";

async function pickPack(title: string, filter: string) {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const res = await open({ multiple: false, title, filters: [{ name: filter, extensions: PACK_EXTENSIONS }] });
  return typeof res === "string" ? res : null;
}

export function FileImport({ onDone }: { onDone: () => void }) {
  const t = useT();
  const [path, setPath] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const preview = useQuery({ queryKey: ["import-preview", path], queryFn: () => api.importPreview(path!), enabled: !!path, retry: 0, gcTime: 0 });
  const task = useTask(taskId);
  const running = !!taskId && (!task || task.status === "running");
  const p = preview.data;

  useEffect(() => {
    if (p) setName(p.name);
  }, [p]);

  const choose = async () => {
    setError(null);
    try {
      const picked = await pickPack(t("import.choose"), t("import.filter"));
      if (picked) setPath(picked);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const start = async () => {
    if (!path || running || !name.trim()) return;
    setError(null);
    try {
      const id = await api.importPack(path, name.trim());
      setTaskId(id);
      const done = await waitForTask(id);
      finishNewInstance(done.instance_id, name.trim(), false);
      if (done.instance_id) usePickedInstance.getState().pick(done.instance_id);
      onDone();
    } catch (e) {
      setError(errorMessage(e));
      setTaskId(null);
    }
  };

  return (
    <div className="flex w-[460px] max-w-full flex-col gap-3">
      {running ? (
        <div role="status" className="flex flex-col gap-2 rounded-card bg-surface2 p-3.5">
          <div className="truncate text-[14px] font-semibold text-text">{name}</div>
          <Progress value={task?.progress ?? null} />
          <div className="truncate text-[12.5px] text-muted">{task?.message || t("import.running")}</div>
        </div>
      ) : !path ? (
        <button
          onClick={() => void choose()}
          className="group flex flex-col items-center gap-2 rounded-card border-2 border-dashed border-line2 px-6 py-7 text-center transition-colors duration-150 hover:border-[var(--ui-accent)] hover:bg-white/[.04]"
        >
          <FileArchive size={22} className="text-muted group-hover:text-text" />
          <span className="text-[14.5px] font-semibold text-text">{t("import.drop_or_choose")}</span>
          <span className="text-[12px] text-muted">{t("import.formats_named")}</span>
        </button>
      ) : preview.isPending ? (
        <Skeleton className="h-[76px] rounded-card" />
      ) : p ? (
        <>
          <div className="flex items-center gap-3 rounded-card bg-surface2 p-3">
            <ProjectIcon src={p.icon} size={48} eager />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14.5px] font-semibold text-text">{p.name}</div>
              <div className="truncate text-[12px] text-muted">{[p.mc_version, formatLoader(p.loader), p.version_name].filter(Boolean).join(" · ")}</div>
            </div>
            <Button size="sm" variant="ghost" onClick={() => void choose()}>
              {t("import.other_file")}
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void start()} className="min-w-0 flex-1" />
            <Button variant="primary" icon={<Upload size={15} />} disabled={!name.trim()} onClick={() => void start()}>
              {t("import.start")}
            </Button>
          </div>
        </>
      ) : null}
      {(error || preview.isError) && (
        <div role="alert" className="flex items-start gap-2 rounded-card bg-danger/[.1] p-3 text-[13px] text-danger">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span className="selectable min-w-0 break-words">
            {error ?? errorMessage(preview.error)}
            {path && <span className="block truncate text-dim">{baseName(path)}</span>}
          </span>
        </div>
      )}
    </div>
  );
}

export function ExternalImport({ folder, onDone }: { folder: boolean; onDone: () => void }) {
  const ext = useExternalImport(true, folder, onDone);
  return (
    <div className="flex w-[520px] max-w-full flex-col gap-3">
      <div className="scroll max-h-[340px] pr-1">{ext.body}</div>
      <div className="flex flex-wrap items-center justify-end gap-2">{ext.footer}</div>
    </div>
  );
}
