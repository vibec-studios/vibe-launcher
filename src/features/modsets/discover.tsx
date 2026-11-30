import { useNavigate } from "@tanstack/react-router";
import { Check, Plus, X } from "lucide-react";
import type { MouseEvent } from "react";
import { Button, IconButton, cn } from "@/components/ui";
import type { InstallProject } from "@/components/content/installStore";
import { useT } from "@/i18n";
import { entryKey, useSets, type SetEntry } from "./api";
import { SetCover } from "./shared";
import { addToSet } from "./components/PasteList";

export function SetAddButton({ setId, project, size = "sm", wide }: { setId: string; project: InstallProject; size?: "sm" | "md"; wide?: boolean }) {
  const t = useT();
  const set = useSets().data?.find((s) => s.id === setId);
  if (!set || project.project_type === "modpack") return null;
  const inSet = set.entries.some((e) => entryKey(e) === `${project.source}:${project.id}`);
  if (inSet)
    return (
      <span className={cn("inline-flex items-center gap-1.5 px-2 text-[13px] font-semibold text-ok", size === "md" ? "h-9" : "h-8")}>
        <Check size={14} strokeWidth={2.5} />
        {t("sets.add.in_set")}
      </span>
    );
  const entry: SetEntry = { source: project.source, project_id: project.id, slug: project.slug || null, title: project.title, icon_url: project.icon_url, project_type: project.project_type, added: 0 };
  return (
    <Button
      size={size}
      variant={wide ? "primary" : "accent"}
      icon={<Plus size={size === "md" ? 15 : 13} />}
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        void addToSet(t, set.id, [entry], set.entries.length);
      }}
    >
      {t("sets.add")}
    </Button>
  );
}

export function SetTargetBanner({ setId }: { setId: string }) {
  const t = useT();
  const nav = useNavigate();
  const set = useSets().data?.find((s) => s.id === setId);
  return (
    <div className="flex h-11 shrink-0 items-center gap-2.5 border-b border-line px-6">
      {set && <SetCover set={set} size={22} />}
      <div className="min-w-0 flex-1 truncate text-[13px] text-muted">
        {t("discover.target_prefix")} <b className="font-semibold text-text">{set?.name ?? "…"}</b>
      </div>
      <Button size="sm" variant="primary" icon={<Check size={14} />} onClick={() => nav({ to: "/modsets", search: { set: setId } })}>
        {t("common.done")}
      </Button>
      <IconButton label={t("discover.target_clear")} tip variant="ghost" size="sm" onClick={() => nav({ to: "/discover", search: (s) => ({ ...s, set: undefined }), replace: true })}>
        <X size={15} />
      </IconButton>
    </div>
  );
}
