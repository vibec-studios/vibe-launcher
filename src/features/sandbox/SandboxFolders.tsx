// Zusätzliche Ordner für die Mod-Sandbox: hinzufügen (Ordnerauswahl), nur lesen / lesen und schreiben, entfernen.
// Jede Freigabe prüft das Backend (`sandbox_folder_check`); abgelehnte Ordner werden nicht übernommen.
import { useState } from "react";
import { FolderOpen, Plus, X } from "lucide-react";
import { Button, IconButton, Select, SettingsCard, confirm, toast } from "@/components/ui";
import { useT } from "@/i18n";
import { api } from "@/lib/api";
import type { SandboxFolder, SandboxSettings } from "@/lib/types";
import { reasonKey, samePath } from "./useSandbox";

async function pickFolder(): Promise<string | null> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const r = await open({ directory: true, multiple: false });
  return typeof r === "string" ? r : null;
}

export function SandboxFolders({ sb, active, onChange }: { sb: SandboxSettings; active: boolean; onChange: (folders: SandboxFolder[]) => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);

  /** Prüft beim Backend; zeigt den Grund und gibt false zurück, wenn der Ordner abgelehnt wird. */
  const check = async (path: string, write: boolean) => {
    const problem = await api.sandboxFolderCheck(path, write);
    if (problem) toast.error(t("sandbox.folders.refused"), t(reasonKey(problem)));
    return !problem;
  };

  const add = async () => {
    setBusy(true);
    try {
      const path = await pickFolder();
      if (!path) return;
      if (sb.folders.some((f) => samePath(f.path, path))) {
        toast.info(t("sandbox.folders.exists"));
        return;
      }
      if (await check(path, false)) onChange([...sb.folders, { path, write: false }]);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const setWrite = async (path: string, write: boolean) => {
    try {
      if (write) {
        const ok = await confirm({
          title: t("sandbox.folders.write.confirm"),
          text: t("sandbox.folders.write.confirm.text", { path }),
          confirmLabel: t("sandbox.folders.write.yes"),
        });
        if (!ok || !(await check(path, true))) return;
      }
      onChange(sb.folders.map((f) => (f.path === path ? { ...f, write } : f)));
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <SettingsCard
      title={t("sandbox.folders")}
      right={
        <Button size="sm" variant="subtle" icon={<Plus size={13} />} loading={busy} onClick={() => void add()}>
          {t("sandbox.folders.add")}
        </Button>
      }
    >
      <div className="flex flex-col gap-2.5 px-4 py-3">
        <p className="text-[12.5px] leading-relaxed text-muted">
          {t("sandbox.folders.desc")} {!active && t("sandbox.folders.inactive")}
        </p>
        {sb.folders.length === 0 ? (
          <p className="text-[12.5px] text-dim">{t("sandbox.folders.empty")}</p>
        ) : (
          <div className="flex flex-col gap-2">
            {sb.folders.map((f) => (
              <div key={f.path} className="flex items-center gap-3 rounded-ctl bg-surface2 py-1.5 pl-3 pr-1.5">
                <FolderOpen size={15} className="shrink-0 text-dim" />
                <span className="selectable min-w-0 flex-1 truncate font-mono text-[12px] text-text" title={f.path}>
                  {f.path}
                </span>
                <div className="w-[170px] shrink-0">
                  <Select<"read" | "write">
                    size="sm"
                    value={f.write ? "write" : "read"}
                    onChange={(v) => void setWrite(f.path, v === "write")}
                    options={[
                      { value: "read", label: t("sandbox.folders.read") },
                      { value: "write", label: t("sandbox.folders.write") },
                    ]}
                  />
                </div>
                <IconButton label={t("common.remove")} variant="ghost" size="sm" onClick={() => onChange(sb.folders.filter((x) => x.path !== f.path))}>
                  <X size={14} />
                </IconButton>
              </div>
            ))}
          </div>
        )}
      </div>
    </SettingsCard>
  );
}
