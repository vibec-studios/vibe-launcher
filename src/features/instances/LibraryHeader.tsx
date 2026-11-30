import { Library, PackageOpen, Plus, Timer } from "lucide-react";
import { DropdownItem, SplitButton } from "@/components/ui";
import { MetaChip } from "@/components/instance/MetaChip";
import { PageHead } from "@/components/PageHead";
import { openNewInstance } from "@/components/instance/actions";
import { openImport } from "@/features/import/importStore";
import { formatDuration } from "@/lib/format";
import type { Instance } from "@/lib/types";
import { useT } from "@/i18n";

export function LibraryHeader({ all }: { all: Instance[] }) {
  const t = useT();
  const played = all.reduce((n, i) => n + i.play_time_secs, 0);
  return (
    <PageHead
      title={<h1>{t("nav.instances")}</h1>}
      chips={
        <>
          <MetaChip icon={<Library size={13} />}>{t("home.summary", { n: all.length })}</MetaChip>
          {played >= 60 && <MetaChip icon={<Timer size={13} />}>{t("home.played", { time: formatDuration(played) })}</MetaChip>}
        </>
      }
      actions={
        <SplitButton
          tour="instances-new"
          menuTour="instances-import"
          icon={<Plus size={16} />}
          label={t("inst.new")}
          onClick={openNewInstance}
          menuLabel={t("home.action.import")}
          menu={
            <DropdownItem icon={<PackageOpen size={14} />} onSelect={() => openImport()}>
              {t("home.action.import")}
            </DropdownItem>
          }
        />
      }
    />
  );
}
