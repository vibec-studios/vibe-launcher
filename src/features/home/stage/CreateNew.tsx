import { useEffect, useState } from "react";
import type { CustomLoaderPack, LoaderKind } from "@/lib/types";
import { api } from "@/lib/api";
import { accentPalette, loaderNames } from "@/lib/format";
import { Button, Input, toast } from "@/components/ui";
import { LoaderLogo } from "./LoaderLogo";
import { LOADERS, pickLoaderVersion, useLoaderVersions } from "@/components/instance/VersionPicker";
import { randomBlockIcon } from "@/components/instance/blocks/catalog";
import { installInstance } from "@/components/instance/actions";
import { useCustomLoaderChoices } from "@/features/customloaders/LoaderPick";
import { packsById } from "@/features/customloaders/labels";
import { PackIcon } from "@/features/customloaders/LoaderBadge";
import { VersionList } from "@/features/instances/new/VersionList";
import { suggestName } from "@/features/instances/new/fields";
import { useT } from "@/i18n";
import { usePickedInstance } from "./InstanceSwitch";

export type LoaderChoice = { kind: LoaderKind; pack: CustomLoaderPack | null };

const tile = "group flex flex-col items-center gap-2 rounded-card bg-surface2 px-3 pb-3 pt-4 text-center shadow-[inset_0_0_0_1px_var(--line-1)] transition-[background-color,transform] duration-150 hover:-translate-y-0.5 hover:bg-surface3";

export function LoaderGrid({ onPick }: { onPick: (c: LoaderChoice) => void }) {
  const t = useT();
  const custom = packsById(useCustomLoaderChoices());
  return (
    <div className="grid w-[520px] max-w-full grid-cols-3 gap-2" role="radiogroup" aria-label={t("newinst.loader")}>
      {LOADERS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onPick({ kind: l, pack: null })}
          className={tile}
        >
          <span className="grid h-12 w-12 place-items-center transition-transform duration-150 group-hover:scale-110">
            <LoaderLogo loader={l} size={40} />
          </span>
          <span className="text-[14px] font-semibold text-text">{loaderNames[l]}</span>
          <span className="text-[11.5px] leading-snug text-muted">{t(`newinst.loader.${l}`)}</span>
        </button>
      ))}
      {custom.map(({ id, versions }) => (
        <button key={id} type="button" onClick={() => onPick({ kind: versions[0].mods, pack: versions[0] })} className={tile}>
          <span className="grid h-12 w-12 place-items-center transition-transform duration-150 group-hover:scale-110">
            <PackIcon src={versions[0].icon_path} size={40} />
          </span>
          <span className="max-w-full truncate text-[14px] font-semibold text-text">{versions[0].name}</span>
          <span className="text-[11.5px] leading-snug text-muted">{t("cl.pick.experimental")}</span>
        </button>
      ))}
    </div>
  );
}

export function VersionStep({ choice, onDone }: { choice: LoaderChoice; onDone: () => void }) {
  const loader = choice.kind;
  const pack = choice.pack;
  const t = useT();
  const [mc, setMc] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const lv = useLoaderVersions(pack ? "vanilla" : loader, mc);
  const loaderVersion = pack ? pack.loader_version : loader === "vanilla" ? null : pickLoaderVersion(lv.data);
  const ready = !!mc && (loader === "vanilla" || !!loaderVersion) && name.trim().length > 0;

  useEffect(() => {
    if (!touched) setName(pack && mc ? `${pack.name} ${mc}` : suggestName({ mc, loader, loaderVersion: null }));
  }, [mc, loader, touched, pack]);

  const create = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      const inst = await api.instanceCreate({
        name: name.trim(),
        mc_version: mc!,
        loader: { kind: loader, version: loaderVersion },
        custom_loader: pack ? { id: pack.id, version: pack.loader_version } : null,
        accent: accentPalette[Math.floor(Math.random() * accentPalette.length)],
        icon: randomBlockIcon(),
        group: null,
      });
      usePickedInstance.getState().pick(inst.id);
      installInstance(inst.id);
      onDone();
    } catch (e) {
      toast.error(e, t("newinst.failed"));
      setBusy(false);
    }
  };

  return (
    <div className="flex w-[520px] max-w-full flex-col gap-3">
      <div className="flex h-[220px] flex-col">
        <VersionList loader={loader} only={pack?.minecraft ?? null} value={mc} onChange={setMc} />
      </div>
      <div className="flex items-center gap-2">
        <Input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setTouched(true);
          }}
          placeholder={t("newinst.name_placeholder")}
          maxLength={64}
          disabled={busy}
          onKeyDown={(e) => e.key === "Enter" && void create()}
          className="min-w-0 flex-1"
        />
        <Button variant="primary" disabled={!ready} loading={busy} onClick={() => void create()}>
          {t("newinst.create")}
        </Button>
      </div>
    </div>
  );
}
