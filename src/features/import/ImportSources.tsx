import { AppWindow, FileArchive, FolderOpen } from "lucide-react";
import { useT } from "@/i18n";
import type { ImportMode } from "./importStore";

const sources = [
  { mode: "file", icon: FileArchive },
  { mode: "launcher", icon: AppWindow },
  { mode: "folder", icon: FolderOpen },
] as const;

export function ImportSources({ onSelect }: { onSelect: (mode: ImportMode) => void }) {
  const t = useT();
  return (
    <div data-tour="import-mode" className="grid min-w-0 grid-cols-3 gap-3 max-[760px]:grid-cols-1">
      {sources.map(({ mode, icon: Icon }) => (
        <button
          key={mode}
          type="button"
          onClick={() => onSelect(mode)}
          className="vl-scard-body group flex min-w-0 flex-col items-start gap-4 rounded-card bg-surface p-5 text-left transition-colors hover:bg-surface2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-card bg-accent/12 text-accent transition-transform duration-150 group-hover:scale-105">
            <Icon size={24} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-semibold text-text">{t(`import.source.${mode}`)}</span>
            <span className="mt-1 text-[13px] leading-snug text-muted">{t(`import.source.${mode}.desc`)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
