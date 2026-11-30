import { ListFilter, X } from "lucide-react";
import type { ReactNode } from "react";
import { DropdownCheckItem, DropdownLabel, DropdownMenu, DropdownSeparator, IconButton, cn } from "@/components/ui";
import { SIDE_FILTERS } from "@/components/content/sides";
import { useT } from "@/i18n";
import type { ContentKind } from "@/lib/types";
import { setContentSort } from "../contentView";
import { orgActive, resetOrgFilter } from "../organize/filter";
import { OrgFilterBar } from "../organize/OrgFilterBar";
import { SORTS, STATUS, q } from "./keys";
import type { ContentFilters } from "./useContentFilters";

interface Props {
  id: string;
  kinds: ContentKind[];
  known: boolean;
  total: number;
  f: ContentFilters;
  children: ReactNode;
}

export function FilterRow({ id, kinds, known, total, f, children }: Props) {
  const t = useT();
  const { sort, desc, setDesc, type, setType, status, setStatus, counts, sideFilter, setSideFilter, orgQ, orgFilter } = f;
  const activeFilters = (status !== "all" ? 1 : 0) + (sideFilter !== "all" ? 1 : 0) + orgActive(orgFilter);
  const statuses = (["all", ...STATUS] as const).filter((s) => s !== "updates" || known);
  return (
    <>
      <div className="flex shrink-0 items-center gap-0.5 rounded-ctl bg-field p-0.5" role="radiogroup" aria-label={t("ipage.ct.type")}>
        <Segment active={type === "all"} onClick={() => setType("all")} count={counts.all}>
          {t("ipage.ct.type.all")}
        </Segment>
        {kinds.map((k) => (
          <Segment key={k} active={type === k} onClick={() => setType(k)} count={counts.kind[k] ?? 0}>
            {t(`content.kind.${k}`)}
          </Segment>
        ))}
      </div>
      <DropdownMenu
        align="start"
        trigger={
          <button
            title={t("ipage.filter")}
            aria-label={t("ipage.filter")}
            className={cn(
              "relative grid h-9 w-9 shrink-0 place-items-center rounded-ctl transition-colors hover:bg-white/[.06] data-[state=open]:bg-white/[.06]",
              activeFilters ? "text-text" : "text-muted hover:text-text",
            )}
          >
            <ListFilter size={16} />
            {activeFilters > 0 && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-dot bg-accent" />}
          </button>
        }
      >
        <DropdownLabel>{t("ipage.filter.status")}</DropdownLabel>
        {statuses.map((s) => (
          <DropdownCheckItem key={s} checked={status === s} onCheckedChange={() => setStatus(s)}>
            <span className="flex w-full items-center gap-3">
              <span className="flex-1">{s === "updates" ? t("ipage.ct.updates") : t(`content.filter.${s}`)}</span>
              {s !== "all" && <span className="text-[12px] tabular-nums text-dim">{q(counts, s)}</span>}
            </span>
          </DropdownCheckItem>
        ))}
        {type === "mod" && (
          <>
            <DropdownSeparator />
            <DropdownLabel>{t("side.filter")}</DropdownLabel>
            {SIDE_FILTERS.map((s) => (
              <DropdownCheckItem key={s} checked={sideFilter === s} onCheckedChange={() => setSideFilter(s)}>
                {t(`side.filter.${s}`)}
              </DropdownCheckItem>
            ))}
          </>
        )}
        <DropdownSeparator />
        <DropdownLabel>{t("ipage.sort")}</DropdownLabel>
        {SORTS.map((s) => (
          <DropdownCheckItem
            key={s}
            checked={sort === s}
            onCheckedChange={() => {
              setContentSort(s);
              setDesc(false);
            }}
          >
            {t(`ipage.sort.${s}`)}
          </DropdownCheckItem>
        ))}
        <DropdownCheckItem checked={desc} onCheckedChange={setDesc}>
          {t("ipage.ct.desc")}
        </DropdownCheckItem>
      </DropdownMenu>
      <OrgFilterBar instanceId={id} data={orgQ.data} total={total} />
      {activeFilters > 0 && (
        <IconButton
          label={t("ipage.filter.reset")}
          tip
          size="sm"
          variant="ghost"
          onClick={() => {
            setStatus("all");
            setSideFilter("all");
            resetOrgFilter(id);
          }}
        >
          <X size={14} />
        </IconButton>
      )}
      {children}
    </>
  );
}

function Segment({ active, onClick, count, children }: { active: boolean; onClick: () => void; count: number; children: ReactNode }) {
  return (
    <button
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-[max(0px,calc(var(--r-ctl)-2px))] px-3 text-[13px] font-semibold whitespace-nowrap transition-colors duration-100",
        active ? "bg-surface3 text-text" : "text-muted hover:text-text",
      )}
    >
      {children}
      {count > 0 && <span className={cn("text-[11.5px] font-medium tabular-nums", active ? "text-muted" : "text-dim")}>{count}</span>}
    </button>
  );
}
