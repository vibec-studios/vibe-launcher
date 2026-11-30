import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, FolderOpen } from "lucide-react";
import type { ExternalLauncher, LauncherKind } from "@/lib/types";
import { api, errorMessage } from "@/lib/api";
import { Button, PixelIcon, Skeleton, Spinner, cn } from "@/components/ui";
import { pickDir } from "@/features/import/external/jobs";
import { useT } from "@/i18n";

const SITE: Partial<Record<LauncherKind, string>> = {
  modrinth: "https://modrinth.com/favicon.ico",
  prism: "https://prismlauncher.org/favicon.ico",
  multimc: "https://multimc.org/favicon.ico",
  curseforge: "https://www.curseforge.com/favicon.ico",
  atlauncher: "https://atlauncher.com/favicon.ico",
  gdlauncher: "https://gdlauncher.com/favicon.ico",
  norisk: "https://norisk.gg/favicon.ico",
};

export function LauncherAppIcon({ kind, size = 36 }: { kind: LauncherKind; size?: number }) {
  const [broken, setBroken] = useState(false);
  const src = SITE[kind];
  if (!src || broken) return <PixelIcon name="import_launcher" size={size} />;
  return <img src={src} alt="" width={size} height={size} onError={() => setBroken(true)} draggable={false} className="shrink-0 rounded-[6px]" />;
}

export function useLaunchers() {
  return useQuery({ queryKey: ["launchers"], queryFn: api.launchersDetect, staleTime: 0, retry: 0 });
}

export function LauncherApps({ onOpen, extra, onExtra, className }: { onOpen: (l: ExternalLauncher) => void; extra: ExternalLauncher[]; onExtra: (l: ExternalLauncher) => void; className?: string }) {
  const t = useT();
  const detect = useLaunchers();
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = [...(detect.data ?? []), ...extra].filter((l) => l.instances.length > 0);

  const scan = async () => {
    setError(null);
    try {
      const dir = await pickDir(t("ext.choose_dir_title"));
      if (!dir) return;
      setScanning(true);
      const l = await api.launcherScanDir(dir);
      onExtra(l);
      onOpen(l);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className={cn("flex w-[460px] max-w-full flex-col gap-2", className)}>
      {detect.isPending ? (
        Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[58px] rounded-card" />)
      ) : list.length ? (
        <div className="scroll -mx-1 flex max-h-[300px] flex-col gap-1.5 px-1">
          {list.map((l) => (
            <button
              key={`${l.id}:${l.path}`}
              onClick={() => onOpen(l)}
              className="group flex shrink-0 items-center gap-3 rounded-card bg-surface2 p-2.5 text-left shadow-[inset_0_0_0_1px_var(--line-1)] transition-colors duration-150 hover:bg-surface3"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center [--pi-accent:var(--ui-accent)] [--pi-ink:var(--text-1)]">
                <LauncherAppIcon kind={l.id} size={34} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-text">{l.name}</span>
                <span className="block truncate text-[11.5px] text-muted">
                  {l.instances.length === 1 ? t("home.import.one") : t("home.import.n", { n: l.instances.length })} · {l.path}
                </span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-dim transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-text" />
            </button>
          ))}
        </div>
      ) : (
        <p className="rounded-card bg-surface2 px-3 py-4 text-center text-[13px] text-muted">{t("ext.none_title")}</p>
      )}
      {error && <p className="text-[12.5px] text-danger">{error}</p>}
      <Button variant="ghost" size="sm" className="self-start" icon={scanning ? <Spinner /> : <FolderOpen size={14} />} disabled={scanning} onClick={() => void scan()}>
        {t("ext.choose_dir")}
      </Button>
    </div>
  );
}
