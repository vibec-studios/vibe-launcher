// Zeile der Inhalte-Tabelle (Aufbau wie die Modrinth App: Auswahl | Icon + Name + Autor/Quelle | Version + Datei |
// Aktionen). memo + stabile Aktionen -> beim Umschalten/Auswählen rendert nur die betroffene Zeile neu.
import { ArrowUpCircle, ArrowUpRight, Check, ExternalLink, FolderOpen, Lock, LockOpen, MoreVertical, Power, PowerOff, RefreshCw, Trash2 } from "lucide-react";
import { memo, type MouseEvent } from "react";
import { ContextItem, ContextMenu, ContextSeparator, DropdownItem, DropdownMenu, DropdownSeparator, Switch, Tag, Tooltip, cn, type MenuItemProps } from "@/components/ui";
import { useT } from "@/i18n";
import type { ContentItem, ContentKind, ContentUpdate } from "@/lib/types";
import { ProjectIcon } from "@/components/content/ProjectIcon";
import { sourceName } from "@/components/content/util";
import { SideTag } from "@/components/content/sides";
import { ManualBadge } from "@/components/content/ManualBadge";
import { OrgBadges } from "./organize/OrgBadges";
import type { OrgGroup, OrgItem } from "./organize/api";

export const ROW_H = 50;
export const GRID =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,170px)_112px] items-center gap-4 px-4 @min-[860px]:grid-cols-[minmax(0,1fr)_minmax(0,240px)_112px]";

export interface RowActions {
  click: (key: string, e: MouseEvent) => void;
  toggle: (key: string) => void;
  context: (key: string) => void;
  /** Ziel-Einträge eines Menüs: Auswahl, falls die Zeile dazugehört */
  menuTargets: (key: string) => ContentItem[];
  setEnabled: (items: ContentItem[], enabled: boolean) => void;
  /** Version fixieren/lösen */
  setPinned: (items: ContentItem[], pinned: boolean) => void;
  update: (items: ContentItem[]) => void;
  /** Gesperrter CurseForge-Download: Dateiseite der neuen Version öffnen und Datei erwarten */
  manualUpdate: (item: ContentItem) => void;
  remove: (items: ContentItem[]) => void;
  openProject: (item: ContentItem) => void;
  openFolder: (kind: ContentKind) => void;
  hasUpdate: (item: ContentItem) => boolean;
  /** Update nur manuell möglich (CurseForge ohne Freigabe für andere Launcher) */
  isManualUpdate: (item: ContentItem) => boolean;
  organize?: (items: ContentItem[], menu: "context" | "dropdown") => React.ReactNode;
}

function RowMenu({ itemKey, actions, Item, Sep, menu }: { itemKey: string; actions: RowActions; Item: (p: MenuItemProps) => React.ReactNode; Sep: () => React.ReactNode; menu: "context" | "dropdown" }) {
  const t = useT();
  const items = actions.menuTargets(itemKey);
  const n = items.length;
  const one = n === 1 ? items[0] : null;
  const anyOn = items.some((i) => i.enabled);
  const anyOff = items.some((i) => !i.enabled);
  const upd = items.filter((i) => actions.hasUpdate(i) && !actions.isManualUpdate(i));
  const manualUpd = one && actions.isManualUpdate(one) ? one : null;
  return (
    <>
      {anyOff && (
        <Item icon={<Power size={14} />} onSelect={() => actions.setEnabled(items, true)}>
          {n > 1 ? t("content.menu.enable_n", { n }) : t("content.menu.enable")}
        </Item>
      )}
      {anyOn && (
        <Item icon={<PowerOff size={14} />} onSelect={() => actions.setEnabled(items, false)}>
          {n > 1 ? t("content.menu.disable_n", { n }) : t("content.menu.disable")}
        </Item>
      )}
      {upd.length > 0 && (
        <Item icon={<RefreshCw size={14} />} onSelect={() => actions.update(upd)}>
          {upd.length > 1 ? t("content.menu.update_n", { n: upd.length }) : t("common.update")}
        </Item>
      )}
      {manualUpd && (
        <Item icon={<ArrowUpRight size={14} />} onSelect={() => actions.manualUpdate(manualUpd)}>
          {t("manual.update")}
        </Item>
      )}
      {items.every((i) => i.pinned) ? (
        <Item icon={<LockOpen size={14} />} onSelect={() => actions.setPinned(items, false)}>
          {t("content.unpin")}
        </Item>
      ) : (
        <Item icon={<Lock size={14} />} onSelect={() => actions.setPinned(items, true)}>
          {t("content.pin")}
        </Item>
      )}
      {actions.organize?.(items, menu)}
      <Sep />
      {one?.project_id && one.source && (
        <Item icon={<ExternalLink size={14} />} onSelect={() => actions.openProject(one)}>
          {t("content.menu.open_on", { source: sourceName(one.source) })}
        </Item>
      )}
      <Item icon={<FolderOpen size={14} />} onSelect={() => actions.openFolder(items[0]?.kind ?? "mod")}>
        {t("content.menu.show_folder")}
      </Item>
      <Sep />
      <Item icon={<Trash2 size={14} />} danger onSelect={() => actions.remove(items)} shortcut={t("content.key.delete")}>
        {n > 1 ? t("content.menu.remove_n", { n }) : t("common.remove")}
      </Item>
    </>
  );
}

export function SelectBox({ state, onClick, label }: { state: "on" | "off" | "mixed"; onClick: (e: MouseEvent) => void; label: string }) {
  return (
    <button
      role="checkbox"
      aria-checked={state === "mixed" ? "mixed" : state === "on"}
      aria-label={label}
      onClick={onClick}
      onDoubleClick={(e) => e.stopPropagation()}
      className={cn(
        "grid h-[18px] w-[18px] place-items-center rounded-xs border transition-colors duration-100",
        state === "off" ? "border-white/20 hover:border-white/40" : "border-accent bg-accent text-[var(--on-accent)]",
      )}
    >
      {state === "on" ? <Check size={12} strokeWidth={3} /> : state === "mixed" ? <span className="h-0.5 w-2 bg-current" /> : null}
    </button>
  );
}

export const ContentRow = memo(function ContentRow({
  item,
  itemKey,
  selected,
  update,
  manual,
  actions,
  showKind,
  org,
  group,
  hasPack,
}: {
  item: ContentItem;
  itemKey: string;
  selected: boolean;
  update: ContentUpdate | undefined;
  /** Aus einem CurseForge-Projekt ohne Freigabe für andere Launcher */
  manual?: boolean;
  actions: RowActions;
  /** Art (Mod/Resourcepack/Shader) zeigen – in der gemischten Ansicht „Alle“ */
  showKind?: boolean;
  org?: OrgItem;
  group?: OrgGroup;
  hasPack?: boolean;
}) {
  const t = useT();
  const author = item.authors.length ? t("discover.by", { author: item.authors.join(", ") }) : null;
  const source = item.source ? sourceName(item.source) : t("content.local");
  return (
    <ContextMenu content={<RowMenu itemKey={itemKey} actions={actions} Item={ContextItem} Sep={ContextSeparator} menu="context" />}>
      <div
        role="row"
        aria-selected={selected}
        onMouseDown={(e) => e.shiftKey && e.preventDefault()}
        onClick={(e) => actions.click(itemKey, e)}
        onDoubleClick={() => item.project_id && actions.openProject(item)}
        onContextMenu={() => actions.context(itemKey)}
        className={cn(
          GRID,
          "vl-crow group h-full border-t border-line transition-colors duration-100",
          selected ? "bg-[color-mix(in_srgb,var(--accent)_9%,transparent)]" : "hover:bg-white/[.025]",
        )}
      >
        <div className={cn("flex min-w-0 items-center gap-3 transition-opacity duration-150", !item.enabled && "opacity-45 grayscale")}>
          <span className="vl-crow-icon relative flex shrink-0">
            <span className="vl-crow-pic flex">
              <ProjectIcon src={item.icon} size={32} />
            </span>
            <span className="vl-crow-sel absolute inset-0 grid place-items-center">
              <SelectBox
                state={selected ? "on" : "off"}
                label={item.name}
                onClick={(e) => {
                  e.stopPropagation();
                  actions.toggle(itemKey);
                }}
              />
            </span>
          </span>
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-[14px] font-semibold text-text">{item.name}</span>
              {manual && <ManualBadge iconOnly tip={t("manual.content_tip")} />}
              {item.kind === "mod" && item.side !== "unknown" && <SideTag side={item.side} iconOnly />}
              {showKind && item.kind !== "mod" && <Tag className="shrink-0">{t(`content.kind1.${item.kind}`)}</Tag>}
              <OrgBadges info={org} group={group} hasPack={hasPack} />
            </div>
            <div className="truncate text-[12.5px] leading-5 text-muted">
              {author && <span>{author} · </span>}
              <span className="text-dim">{source}</span>
            </div>
          </div>
        </div>
        <div className={cn("min-w-0 transition-opacity duration-150", !item.enabled && "opacity-45")}>
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-[13px] font-medium text-muted" title={item.file_name}>
              {item.version ?? "–"}
            </span>
            {item.pinned && (
              <Tooltip content={t("content.pinned")}>
                <span className="shrink-0 text-muted" aria-label={t("content.pinned_short")}>
                  <Lock size={13} />
                </span>
              </Tooltip>
            )}
          </div>
          {update?.manual && !item.pinned ? (
            <Tooltip content={<span className="block max-w-[260px] leading-snug">{t("manual.update_tip", { version: update.new_version.version_number })}</span>}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  actions.manualUpdate(item);
                }}
                onDoubleClick={(e) => e.stopPropagation()}
                className="flex max-w-full items-center gap-1 truncate text-left text-[12px] font-semibold leading-5 text-accent hover:underline"
                title={item.file_name}
              >
                <span className="truncate">{t("manual.update_to", { version: update.new_version.version_number })}</span>
                <ExternalLink size={11} className="shrink-0" />
              </button>
            </Tooltip>
          ) : null}
        </div>
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
          {update?.manual && !item.pinned && (
            <Tooltip content={<span className="block max-w-[260px] leading-snug">{t("manual.update_tip", { version: update.new_version.version_number })}</span>}>
              <button
                aria-label={t("manual.update")}
                onClick={() => actions.manualUpdate(item)}
                className="grid h-8 w-8 place-items-center rounded-ctl text-accent transition-colors duration-100 hover:bg-accent hover:text-[var(--on-accent)]"
              >
                <ArrowUpRight size={17} />
              </button>
            </Tooltip>
          )}
          {update && !update.manual && !item.pinned && (
            <Tooltip content={t("content.update_to", { version: update.new_version.version_number })}>
              <button
                aria-label={t("common.update")}
                onClick={() => actions.update([item])}
                className="grid h-8 w-8 place-items-center rounded-ctl text-accent transition-colors duration-100 hover:bg-accent hover:text-[var(--on-accent)]"
              >
                <ArrowUpCircle size={16} />
              </button>
            </Tooltip>
          )}
          <Switch checked={item.enabled} onChange={(v) => actions.setEnabled([item], v)} label={item.enabled ? t("content.menu.disable") : t("content.menu.enable")} />
          <DropdownMenu
            trigger={
              <button
                aria-label={t("common.more")}
                className="grid h-8 w-8 place-items-center rounded-ctl text-dim transition-colors duration-100 hover:bg-white/[.06] hover:text-text data-[state=open]:bg-white/[.06] data-[state=open]:text-text"
              >
                <MoreVertical size={16} />
              </button>
            }
          >
            <RowMenu itemKey={itemKey} actions={actions} Item={DropdownItem} Sep={DropdownSeparator} menu="dropdown" />
          </DropdownMenu>
        </div>
      </div>
    </ContextMenu>
  );
});

export function RowSkeleton() {
  return (
    <div className={cn(GRID, "border-t border-line")} style={{ height: ROW_H }}>
      <div className="flex items-center gap-3">
        <div className="skeleton h-8 w-8 shrink-0" />
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="skeleton h-3.5 w-2/5" />
          <div className="skeleton h-2.5 w-1/4" />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="skeleton h-3 w-16" />
        <div className="skeleton h-2.5 w-28" />
      </div>
      <div className="skeleton ml-auto h-5 w-9" />
    </div>
  );
}
