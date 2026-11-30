import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ClipboardPaste, FolderInput, Layers, MoreHorizontal, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, DropdownItem, DropdownMenu, EmptyState, ErrorState, IconButton, Page, Skeleton, SplitButton, Switch, Tabs, toast } from "@/components/ui";
import { toolRow } from "@/features/instances/page/ListPanel";
import { SubNav } from "@/features/instances/page/SubNav";
import { useT } from "@/i18n";
import type { ProjectType } from "@/lib/types";
import { entryKey, invalidateSets, setsApi, useSets, type SetEntry } from "../api";
import { route } from "../route";
import { SetCover } from "../shared";
import { AddDialog, TYPES, type AddMode } from "./AddPanel";
import { CompatPanel } from "./CompatPanel";
import { EntryRow, NameEditor, compatLine } from "./EntryRow";
import { ApplyMenu, SetMenuItems } from "./SetMenus";

export function SetEditor({ id }: { id: string }) {
  const t = useT();
  const nav = useNavigate();
  const search = route.useSearch();
  const { data, isLoading, isError, error, refetch } = useSets();
  const set = data?.find((s) => s.id === id);
  const [tab, setTab] = useState<"content" | "compat">("content");
  const [filter, setFilter] = useState<ProjectType | "all">("all");
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [addMode, setAddMode] = useState<Exclude<AddMode, "search"> | null>(search.add === "search" ? null : (search.add ?? null));
  const compat = useQuery({ queryKey: ["mod-sets", "compat", id, set?.updated], queryFn: () => setsApi.compat(id), staleTime: 10 * 60_000, enabled: !!set?.entries.length });
  const compatByKey = useMemo(() => new Map((compat.data?.entries ?? []).map((e) => [e.key, e])), [compat.data]);

  if (isError && !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (isLoading || !data)
    return (
      <div className="flex flex-col gap-4 px-6 pt-4">
        <Skeleton className="h-16 w-[420px]" />
        <Skeleton className="h-[300px]" />
      </div>
    );
  if (!set) return <EmptyState className="mt-10" title={t("sets.empty.title")} action={<Button onClick={() => nav({ to: "/modsets", search: {} })}>{t("sets.back")}</Button>} />;

  const types = TYPES.filter((k) => set.entries.some((e) => e.project_type === k));
  const shown = set.entries.filter((e) => filter === "all" || e.project_type === filter);
  const setTemplate = async (enabled: boolean) => {
    setSavingTemplate(true);
    try {
      await setsApi.setApplyOnCreate(set.id, enabled);
      await invalidateSets();
    } catch (e) {
      toast.error(e);
    } finally {
      setSavingTemplate(false);
    }
  };
  const remove = async (e: SetEntry) => {
    try {
      await setsApi.removeEntries(set.id, [entryKey(e)]);
      await invalidateSets();
      toast.info(t("sets.removed_entry", { name: e.title }), undefined, {
        label: t("sets.undo"),
        onClick: () => void setsApi.addEntries(set.id, [e]).then(() => invalidateSets()),
      });
    } catch (err) {
      toast.error(err);
    }
  };

  return (
    <Page className="@container">
      <div className="flex items-center gap-5 pb-1 pt-2">
        <SetCover set={set} size={72} />
        <NameEditor
          set={set}
          extra={
            <label className="flex h-7 cursor-pointer items-center gap-2 rounded-pill bg-white/[.045] px-2.5">
              <Switch checked={set.apply_on_create} disabled={savingTemplate} onChange={setTemplate} label={t("sets.template")} />
              {t("sets.template")}
            </label>
          }
        />
        <div className="flex shrink-0 items-center gap-2">
          <ApplyMenu
            setIds={[set.id]}
            trigger={
              <Button variant="primary" icon={<Layers size={15} />} disabled={!set.entries.length}>
                {t("sets.apply_to")}
              </Button>
            }
          />
          <DropdownMenu
            trigger={
              <IconButton label={t("common.more")} tip className="h-10 w-10 data-[state=open]:bg-surface3 data-[state=open]:text-text">
                <MoreHorizontal size={18} />
              </IconButton>
            }
          >
            <SetMenuItems set={set} onDeleted={() => nav({ to: "/modsets", search: {} })} />
          </DropdownMenu>
        </div>
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "content", label: t("sets.tab.content"), badge: set.entries.length },
          { value: "compat", label: t("sets.tab.compat") },
        ]}
      />
      {tab === "compat" ? (
        <CompatPanel set={set} />
      ) : (
        <div className="flex min-w-0 flex-col overflow-hidden rounded-card border border-line bg-panel">
          <div className={toolRow}>
            {types.length > 1 && (
              <SubNav<ProjectType | "all">
                value={filter}
                onChange={setFilter}
                items={(["all", ...types] as const).map((k) => ({
                  value: k,
                  label: k === "all" ? t("sets.filter.all") : t(`sets.type.${k}`),
                  count: k === "all" ? set.entries.length : set.entries.filter((e) => e.project_type === k).length,
                }))}
              />
            )}
            <div className="flex-1" />
            <SplitButton
              variant="accent"
              icon={<Plus size={16} />}
              label={t("sets.add")}
              onClick={() => nav({ to: "/discover", search: { set: set.id, type: "mod" } })}
              menuLabel={t("common.more")}
              menu={
                <>
                  <DropdownItem icon={<ClipboardPaste size={14} />} onSelect={() => setAddMode("paste")}>
                    {t("sets.add.paste")}
                  </DropdownItem>
                  <DropdownItem icon={<FolderInput size={14} />} onSelect={() => setAddMode("instance")}>
                    {t("sets.add.instance")}
                  </DropdownItem>
                </>
              }
            />
          </div>
          {set.entries.length === 0 ? (
            <EmptyState className="border-t border-line py-14" icon="layers" title={t("sets.content_empty")} text={t("sets.content_empty_text")} />
          ) : (
            <div className="flex flex-col border-t border-line">
              {shown.map((e) => (
                <EntryRow key={entryKey(e)} e={e} compat={compatLine(t, compatByKey.get(entryKey(e)))} onRemove={() => void remove(e)} />
              ))}
            </div>
          )}
        </div>
      )}
      <AddDialog set={set} mode={addMode} onMode={setAddMode} onClose={() => setAddMode(null)} />
    </Page>
  );
}
