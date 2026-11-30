import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import type { Instance } from "@/lib/types";
import { formatRelative, instanceAccent } from "@/lib/format";
import { cn } from "@/components/ui";
import { InstanceIcon } from "@/components/instance/InstanceIcon";
import { useCustomLoaders } from "@/features/customloaders/api";
import { useT } from "@/i18n";
import { continueMeta } from "../Continue";
import { usePickedInstance } from "./InstanceSwitch";

export function SwitchList({ current, list, onDone }: { current: Instance; list: Instance[]; onDone: () => void }) {
  const t = useT();
  const packs = useCustomLoaders().data;
  const pick = usePickedInstance((s) => s.pick);
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? list.filter((i) => i.name.toLowerCase().includes(q) || i.mc_version.includes(q)) : list;
  }, [list, query]);

  return (
    <div className="flex w-[460px] max-w-full flex-col gap-2.5">
      <label className="flex h-9 items-center gap-2 rounded-ctl bg-surface2 px-3 shadow-[inset_0_0_0_1px_var(--line-1)] focus-within:shadow-[inset_0_0_0_1px_var(--ui-accent)]">
        <Search size={14} className="shrink-0 text-muted" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("instances.search")}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-text outline-none placeholder:text-dim"
        />
      </label>
      <div className="scroll -mx-1 flex max-h-[320px] flex-col gap-0.5 px-1">
        {shown.map((i) => {
          const on = i.id === current.id;
          return (
            <button
              key={i.id}
              onClick={() => {
                pick(i.id);
                onDone();
              }}
              className={cn(
                "flex h-12 shrink-0 items-center gap-3 rounded-ctl px-2 text-left transition-colors duration-100",
                on ? "bg-surface3" : "hover:bg-white/[.06]",
              )}
            >
              <InstanceIcon icon={i.icon} seed={i.id} accent={instanceAccent(i.id, i.accent)} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-text">{i.name}</span>
                <span className="block truncate text-[11.5px] text-muted">{continueMeta(i, t, packs).slice(0, 2).join(" · ")}</span>
              </span>
              {i.last_played && <span className="shrink-0 text-[11px] text-dim">{formatRelative(i.last_played)}</span>}
              {on && <Check size={14} className="shrink-0 text-ok" />}
            </button>
          );
        })}
        {!shown.length && <p className="px-2 py-4 text-center text-[13px] text-dim">{t("instances.no_match")}</p>}
      </div>
    </div>
  );
}
