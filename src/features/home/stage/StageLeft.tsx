import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import type { Instance } from "@/lib/types";
import { instanceAccent } from "@/lib/format";
import { ContextMenu } from "@/components/ui";
import { InstanceIcon } from "@/components/instance/InstanceIcon";
import { InstanceContextMenuContent } from "@/components/instance/InstanceMenu";
import { PlayButton } from "@/components/instance/PlayButton";
import { accentVars } from "@/components/instance/accent";
import { useCustomLoaders } from "@/features/customloaders/api";
import { useT } from "@/i18n";
import { continueMeta } from "../Continue";
import { SwitchButton } from "./InstanceSwitch";

export function CreateButton({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <button
      onClick={onClick}
      aria-label={t("home.stage.create")}
      title={t("home.stage.create")}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-ctl bg-surface2 text-muted shadow-[inset_0_0_0_1px_var(--line-1)] transition-colors duration-150 hover:bg-surface3 hover:text-text"
    >
      <Plus size={18} />
    </button>
  );
}

export function StageContinue({ instance: i, onCreate, onSwitch }: { instance: Instance; onCreate: () => void; onSwitch: () => void }) {
  const t = useT();
  const nav = useNavigate();
  const packs = useCustomLoaders().data;
  const accent = instanceAccent(i.id, i.accent);
  const open = () => nav({ to: "/instances/$id", params: { id: i.id }, search: { tab: "content" } });
  return (
    <section data-part="home-hero" aria-label={t("home.continue")} className="flex p-2.5 pl-3" style={accentVars(accent)}>
      <div className="flex min-w-0 items-center gap-4">
        <ContextMenu content={<InstanceContextMenuContent instance={i} />}>
          <button onClick={open} className="flex min-w-0 max-w-[290px] items-center gap-3 text-left">
            <InstanceIcon icon={i.icon} seed={i.id} accent={accent} size={44} />
            <span className="min-w-0 flex-1">
              <span className="vl-scene-title block truncate text-[16px] font-semibold text-text hover:underline" title={i.name}>
                {i.name}
              </span>
              <span className="block truncate text-meta text-muted">{continueMeta(i, t, packs).join(" · ")}</span>
            </span>
          </button>
        </ContextMenu>
        <div className="flex shrink-0 items-center gap-1.5">
          <PlayButton instance={i} size="lg" className="vl-scene-play" />
          <SwitchButton onClick={onSwitch} />
          <CreateButton onClick={onCreate} />
        </div>
      </div>
    </section>
  );
}
