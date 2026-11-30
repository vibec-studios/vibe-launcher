import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useBackStep } from "@/app/useBackStep";
import { Term } from "@/features/help/glossary/Term";
import { ArrowLeft, ArrowRight, Box } from "lucide-react";
import { api } from "@/lib/api";
import { useInstances } from "@/lib/queries";
import { accentPalette, loaderColors, loaderNames } from "@/lib/format";
import { Button, ErrorState, Field, Input, Select, Skeleton, toast } from "@/components/ui";
import { isBlockIcon, randomBlockIcon } from "@/components/instance/blocks/catalog";
import { pickLoaderVersion, useLoaderVersions, type VersionValue } from "@/components/instance/VersionPicker";
import { installInstance } from "@/components/instance/actions";
import { MetaChip } from "@/components/instance/MetaChip";
import { useT } from "@/i18n";
import { ClientPackPicker, installPackAfterCreate } from "../settings/ClientPacks";
import { SetPicker, installSetsAfterCreate, useNewInstanceSets } from "@/features/modsets/SetPicker";
import { GroupField, suggestName } from "./fields";
import { IconPicker } from "./IconPicker";
import { LoaderCards } from "./LoaderCards";
import { VersionList } from "./VersionList";
import { CustomLoaderCards, CustomLoaderVersionSelect, useCustomLoaderChoices } from "@/features/customloaders/LoaderPick";
import { findPack } from "@/features/customloaders/api";
import type { CustomLoaderRef } from "@/lib/types";

// ------------------------------------------------------------------ Tab: Eigene

const STEPS = ["loader", "version", "details"] as const;
type Step = (typeof STEPS)[number];

export function CustomTab({ onDone, onBusy }: { onDone: () => void; onBusy: (b: boolean) => void }) {
  const t = useT();
  const nav = useNavigate();
  const { data: instances = [] } = useInstances();
  const groups = useMemo(() => [...new Set(instances.map((i) => i.group).filter((g): g is string => !!g))].sort(), [instances]);

  const [step, setStepState] = useState<Step>("loader");
  const [furthest, setFurthest] = useState(0);
  const setStep = (s: Step) => {
    setStepState(s);
    setFurthest((f) => Math.max(f, STEPS.indexOf(s)));
  };
  const [ver, setVer] = useState<VersionValue>({ mc: null, loader: "fabric", loaderVersion: null });
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [accent, setAccent] = useState(() => accentPalette[Math.floor(Math.random() * accentPalette.length)]);
  const [group, setGroup] = useState("");
  const [icon, setIcon] = useState<string | null>(randomBlockIcon);
  const [pack, setPack] = useState<string | null>(null);
  const customPacks = useCustomLoaderChoices();
  const [custom, setCustom] = useState<CustomLoaderRef | null>(null);
  const customPack = findPack(customPacks, custom);
  const pickCustom = (r: CustomLoaderRef) => {
    const p = findPack(customPacks, r);
    if (!p) return;
    setCustom(r);
    setVer((v) => ({ mc: v.mc && p.minecraft.includes(v.mc) ? v.mc : null, loader: p.mods, loaderVersion: p.loader_version }));
  };
  // „Mit Mod-Sets starten“: nach dem Anlegen alles Passende aus diesen Sets installieren
  const { setIds, setSetIds, setsLoading } = useNewInstanceSets();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!nameTouched) setName(customPack && ver.mc ? `${customPack.name} ${ver.mc}` : suggestName(ver));
  }, [ver.mc, ver.loader, nameTouched, customPack?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  // Loader-Version: empfohlene (erste stabile) vorauswählen
  const lv = useLoaderVersions(custom ? "vanilla" : ver.loader, ver.mc);
  useEffect(() => {
    if (ver.loader === "vanilla" || custom) return;
    const list = lv.data;
    if (!list) return;
    if (!ver.loaderVersion || !list.some((x) => x.version === ver.loaderVersion)) {
      const pick = pickLoaderVersion(list);
      if (pick !== ver.loaderVersion) setVer((v) => ({ ...v, loaderVersion: pick }));
    }
  }, [lv.data, ver.loader, ver.mc, ver.loaderVersion, custom]);

  const needsLv = ver.loader !== "vanilla" && !custom;
  const gameReady = !!ver.mc && (!needsLv || !!ver.loaderVersion) && (!custom || !!customPack);
  const valid = !setsLoading && gameReady && name.trim().length > 0;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    onBusy(true);
    try {
      const inst = await api.instanceCreate({
        name: name.trim(),
        mc_version: ver.mc!,
        loader: { kind: ver.loader, version: needsLv || custom ? ver.loaderVersion : null },
        custom_loader: custom,
        accent,
        icon: isBlockIcon(icon) ? icon : null,
        group: group.trim() || null,
      });
      if (icon && !isBlockIcon(icon)) await api.instanceSetIcon(inst.id, icon).catch((e) => toast.error(e, t("inst.icon.failed")));
      onDone();
      nav({ to: "/instances/$id", params: { id: inst.id }, search: { tab: "content" } });
      installInstance(inst.id);
      // Client-Pack (falls gewählt) parallel zur Spiel-Installation in mods/ legen
      void (async () => {
        if (pack && needsLv) await installPackAfterCreate(t, inst.id, pack);
        if (setIds.length) await installSetsAfterCreate(t, inst.id, setIds);
      })();
    } catch (e) {
      toast.error(e, t("newinst.failed"));
      setBusy(false);
      onBusy(false);
    }
  };

  useBackStep(
    () => {
      const i = STEPS.indexOf(step);
      if (i <= 0 || busy) return false;
      setStepState(STEPS[i - 1]);
      return true;
    },
    () => {
      const i = STEPS.indexOf(step);
      if (i >= furthest || (STEPS[i + 1] === "details" && !gameReady)) return true;
      setStepState(STEPS[i + 1]);
      return true;
    },
  );

  const lvOptions = (lv.data ?? []).map((x) => ({ value: x.version, label: x.version, hint: x.stable ? t("newinst.stable") : t("newinst.beta") }));

  return (
    <>
      {step === "loader" ? (
        <div className="scroll flex min-h-0 flex-1 flex-col gap-3 px-6 py-5">
          <h3 className="text-[12.5px] font-semibold text-muted"><Term id="loader">{t("newinst.loader")}</Term></h3>
          <LoaderCards
            value={custom ? null : ver.loader}
            onChange={(loader) => {
              if (loader !== ver.loader || custom) {
                setCustom(null);
                setVer({ ...ver, loader, loaderVersion: null });
              }
              setStep("version");
            }}
          />
          <CustomLoaderCards
            packs={customPacks}
            value={custom}
            onChange={(r) => {
              pickCustom(r);
              setStep("version");
            }}
          />
        </div>
      ) : step === "version" ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2 px-6 py-5">
          <div className="flex min-h-8 items-center gap-3">
            <h3 className="flex-1 text-[12.5px] font-semibold text-muted">{t("newinst.version")}</h3>
            {needsLv && (
              <div className="flex items-center gap-2">
                <span className="text-[12.5px] text-dim">{t("newinst.loader_version", { loader: loaderNames[ver.loader] })}</span>
                <div className="w-[170px]">
                  {ver.mc && lv.isLoading ? (
                    <Skeleton className="h-8" />
                  ) : (
                    <Select
                      size="sm"
                      value={ver.loaderVersion}
                      onChange={(x) => setVer({ ...ver, loaderVersion: x })}
                      options={lvOptions}
                      placeholder={!ver.mc ? "–" : lvOptions.length ? t("newinst.loader_version_pick") : t("newinst.loader_version_none")}
                      disabled={!lvOptions.length}
                    />
                  )}
                </div>
              </div>
            )}
            {custom && <CustomLoaderVersionSelect packs={customPacks} value={custom} onChange={pickCustom} />}
          </div>
          <div className="flex min-h-0 flex-1 flex-col">
            <VersionList
              loader={ver.loader}
              only={customPack?.minecraft ?? null}
              value={ver.mc}
              onChange={(mc) => mc !== ver.mc && setVer({ ...ver, mc, loaderVersion: custom ? ver.loaderVersion : null })}
            />
          </div>
          {needsLv && ver.mc && lv.isSuccess && !lvOptions.length && <p role="status" className="text-[13px] text-warn">{t("newinst.loader_version_none")}</p>}
          {needsLv && lv.isError && <ErrorState error={lv.error} onRetry={() => lv.refetch()} />}
        </div>
      ) : (
        <div className="scroll flex min-h-0 flex-1 flex-col gap-4 px-6 py-5">
          <div className="flex min-w-0 items-center gap-4 rounded-card border border-line bg-surface p-4">
            <IconPicker icon={icon} accent={accent} onIcon={setIcon} onAccent={setAccent} />
            <Field label={t("newinst.name")} className="min-w-0 flex-1">
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameTouched(true);
                }}
                placeholder={t("newinst.name_placeholder")}
                maxLength={64}
                autoFocus
                disabled={busy}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void submit();
                }}
              />
            </Field>
          </div>
          <Field label={t("newinst.group")}>
            <GroupField value={group} onChange={setGroup} groups={groups} />
          </Field>
          {needsLv && (
            <Field label={t("cp.new.label")}>
              <ClientPackPicker mc={ver.mc} loader={ver.loader} value={pack} onChange={setPack} />
            </Field>
          )}
          <Field label={t("newinst.sets")}>
            <SetPicker mc={ver.mc} loader={ver.loader} value={setIds} onChange={setSetIds} />
          </Field>
        </div>
      )}
      <footer className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-line px-6 py-3">
        <div className="min-w-0 flex-1">
          {step !== "loader" && (
            <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium text-text">
              <MetaChip icon={<span className="h-2 w-2 rounded-dot" style={{ background: customPack ? "var(--text-2)" : loaderColors[ver.loader] }} />}>
                {customPack ? `${customPack.name} ${customPack.loader_version}` : needsLv ? `${loaderNames[ver.loader]} ${ver.loaderVersion ?? ""}`.trim() : loaderNames.vanilla}
              </MetaChip>
              {ver.mc && <MetaChip icon={<Box size={13} />}>{`Minecraft ${ver.mc}`}</MetaChip>}
            </div>
          )}
        </div>
        {step === "loader" ? (
          <Button variant="subtle" onClick={onDone}>{t("common.cancel")}</Button>
        ) : step === "version" ? (
          <>
            <Button variant="subtle" onClick={() => setStep("loader")} icon={<ArrowLeft size={16} />}>{t("common.back")}</Button>
            <Button variant="primary" disabled={!gameReady} onClick={() => setStep("details")} icon={<ArrowRight size={16} />}>
              {t("newinst.next")}
            </Button>
          </>
        ) : (
          <>
            <Button variant="subtle" onClick={() => setStep("version")} disabled={busy} icon={<ArrowLeft size={16} />}>{t("common.back")}</Button>
            <Button variant="primary" onClick={submit} disabled={!valid} loading={busy}>
              {t("newinst.create")}
            </Button>
          </>
        )}
      </footer>
    </>
  );
}
