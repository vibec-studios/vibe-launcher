import { Cloud, FolderOpen, Images, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { IconButton, Select, cn, toast } from "@/components/ui";
import { MetaChip } from "@/components/instance/MetaChip";
import { PageHead } from "@/components/PageHead";
import { useT } from "@/i18n";
import { ALL, route } from "../layout";
import type { useScreenshots } from "../shots";

export function ShotsToolbar({
  q,
  count,
  instance,
  sharing,
  filterOptions,
  onCloud,
}: {
  q: ReturnType<typeof useScreenshots>;
  count: number;
  instance: string | undefined;
  sharing: boolean;
  filterOptions: { value: string; label: string; hint: string }[];
  onCloud: () => void;
}) {
  const t = useT();
  const nav = route.useNavigate();
  return (
    <div className="flex shrink-0 flex-col gap-4 px-6 pb-1 pt-4">
      <PageHead
        title={<h1>{t("nav.screenshots")}</h1>}
        chips={q.data && count > 0 && <MetaChip icon={<Images size={13} />}>{t(count === 1 ? "shots.count_one" : "shots.count", { n: count.toLocaleString() })}</MetaChip>}
        actions={
          <>
            {instance && (
              <IconButton label={t("common.open_folder")} tip variant="ghost" onClick={() => api.instanceOpenFolder(instance, "screenshots").catch((e) => toast.error(e))}>
                <FolderOpen size={16} />
              </IconButton>
            )}
            {sharing && (
              <IconButton label={t("shotshare.cloud.title")} tip variant="ghost" onClick={onCloud}>
                <Cloud size={16} />
              </IconButton>
            )}
            <IconButton label={t("shots.reload")} tip variant="ghost" onClick={() => q.refetch()}>
              <RefreshCw size={15} className={cn(q.isFetching && "animate-spin")} />
            </IconButton>
          </>
        }
      />
      <div data-tour="gallery-filter" className="w-[260px] min-w-[160px]">
        <Select<string> value={instance ?? ALL} onChange={(v) => nav({ search: { instance: v === ALL ? undefined : v }, replace: true })} options={filterOptions} />
      </div>
    </div>
  );
}
