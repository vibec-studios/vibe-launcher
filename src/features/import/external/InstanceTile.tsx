import { AlertTriangle } from "lucide-react";
import { Input, cn } from "@/components/ui";
import { ProjectIcon } from "@/components/content/ProjectIcon";
import { SelectBox } from "@/features/content/ContentRow";
import { useT } from "@/i18n";
import { formatLoader, loaderNames } from "@/lib/format";
import type { ExternalInstance } from "@/lib/types";

export function InstanceTile({ inst, selected, onToggle, version, onVersion }: { inst: ExternalInstance; selected: boolean; onToggle: () => void; version: string; onVersion: (v: string) => void }) {
  const tr = useT();
  const sub = [inst.mc_version ? `${loaderNames[inst.loader.kind]} ${inst.mc_version}` : formatLoader(inst.loader), tr("ext.mods", { n: inst.mod_count })].join(" · ");
  return (
    <div
      role="gridcell"
      onClick={onToggle}
      className={cn(
        "relative flex min-w-0 cursor-pointer flex-col gap-2.5 rounded-card border p-3 transition-colors duration-100",
        selected ? "border-accent/40 bg-accent/[.08] hover:bg-accent/[.11]" : "border-line bg-surface hover:bg-surface2",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <ProjectIcon src={inst.icon} size={40} />
        <SelectBox
          state={selected ? "on" : "off"}
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          label={inst.name}
        />
      </div>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[14px] font-semibold text-text" title={inst.name}>
            {inst.name}
          </span>
          {inst.warning && (
            <span title={inst.warning} className="shrink-0 text-warn">
              <AlertTriangle size={13} />
            </span>
          )}
        </div>
        <div className="truncate text-[12.5px] text-muted">{sub}</div>
        {inst.imported_as && <div className="mt-1.5 inline-flex rounded-xs bg-white/[.06] px-1.5 py-px text-caption text-muted">{tr("ext.imported")}</div>}
      </div>
      {!inst.mc_version && (
        <div onClick={(e) => e.stopPropagation()}>
          <Input value={version} onChange={(e) => onVersion(e.target.value)} placeholder={tr("ext.version_placeholder")} aria-label={tr("ext.version_needed")} invalid={selected && !version.trim()} />
        </div>
      )}
    </div>
  );
}
