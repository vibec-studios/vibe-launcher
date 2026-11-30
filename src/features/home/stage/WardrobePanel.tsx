import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check, Shirt, X } from "lucide-react";
import { api } from "@/lib/api";
import type { SkinVariant } from "@/lib/types";
import { Button, IconButton, Skeleton, Tabs, cn, toast } from "@/components/ui";
import { CapeTile } from "@/features/skins/components/CapeTiles";
import { setProfile, skq } from "@/features/skins/library";
import { useSkinFront } from "@/features/skins/render";
import { useT } from "@/i18n";
import { usePlayer } from "./usePlayer";
import { useStageView } from "./view";

type Tab = "skins" | "capes";

const tile = "flex min-w-0 flex-col items-center gap-1.5 rounded-card p-2 transition-colors duration-100";

function SkinTile({ url, variant, name, selected, onClick }: { url: string | null; variant: SkinVariant; name: string; selected: boolean; onClick: () => void }) {
  const img = useSkinFront(url, variant, 4);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(tile, selected ? "bg-white/[.14] shadow-[inset_0_0_0_2px_var(--accent)]" : "bg-white/[.05] hover:bg-white/[.1]")}
    >
      <span className="grid h-[100px] place-items-center">
        {img ? <img src={img} alt="" draggable={false} className="h-24 w-12 [image-rendering:pixelated]" /> : <Skeleton className="h-24 w-12" />}
      </span>
      <span className="w-full truncate text-center text-[11.5px] font-medium text-text">{name}</span>
    </button>
  );
}

export function WardrobePanel({ show }: { show: boolean }) {
  const t = useT();
  const nav = useNavigate();
  const p = usePlayer();
  const dress = useStageView((s) => s.dress);
  const setDress = useStageView((s) => s.setDress);
  const close = useStageView((s) => s.setSkins);
  const [tab, setTab] = useState<Tab>("skins");
  const [busy, setBusy] = useState(false);
  const lib = useQuery({ queryKey: skq.library, queryFn: api.skinLibraryList, staleTime: Infinity, enabled: show });
  const active = p.capes.find((c) => c.state === "ACTIVE")?.id ?? null;
  const cape = dress.cape === undefined ? active : dress.cape;
  const changed = !!dress.skin || (dress.cape !== undefined && dress.cape !== active);

  const wear = async () => {
    if (!p.account || busy) return;
    setBusy(true);
    try {
      if (dress.skin) setProfile(await api.skinApplyLibrary(p.account.id, dress.skin.id, null));
      if (dress.cape !== undefined && dress.cape !== active) setProfile(await api.capeSet(p.account.id, dress.cape));
      toast.success(t("skins.applied"));
      setDress({});
    } catch (e) {
      toast.error(e, t("skins.error.apply"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pointer-events-none absolute bottom-6 right-6 top-4 flex flex-col justify-center">
      <aside
        className={cn(
          "vl-scene-glass flex max-h-full w-[320px] flex-col overflow-hidden rounded-panel transition-[opacity,transform] duration-300",
          show ? "pointer-events-auto translate-x-0 opacity-100" : "translate-x-8 opacity-0",
        )}
      >
        <div className="flex items-center gap-2 px-4 pb-1 pt-3.5">
          <Shirt size={16} className="text-white/70" />
          <h2 className="flex-1 text-[15px] font-semibold text-text">{t("home.stage.skins")}</h2>
          <IconButton label={t("common.close")} variant="ghost" size="sm" onClick={() => close(false)}>
            <X size={15} />
          </IconButton>
        </div>
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          className="px-3"
          items={[
            { value: "skins", label: t("home.stage.tab_skins") },
            { value: "capes", label: t("home.stage.tab_capes") },
          ]}
        />
        <div className="scroll min-h-0 flex-1 px-3 pb-3 pt-1">
          {tab === "skins" ? (
            <div className="grid grid-cols-3 gap-2">
              <SkinTile url={p.skin} variant={p.variant} name={t("home.stage.skins_current")} selected={!dress.skin} onClick={() => setDress({ ...dress, skin: undefined })} />
              {(lib.data ?? []).map((s) => (
                <SkinTile
                  key={s.id}
                  url={s.data_url}
                  variant={s.variant}
                  name={s.name}
                  selected={dress.skin?.id === s.id}
                  onClick={() => setDress({ ...dress, skin: { id: s.id, url: s.data_url, variant: s.variant } })}
                />
              ))}
            </div>
          ) : p.capes.length ? (
            <div className="flex flex-wrap gap-2">
              <CapeTile label={t("skins.no_cape")} selected={cape === null} active={active === null} onClick={() => setDress({ ...dress, cape: null })} />
              {p.capes.map((c) => (
                <CapeTile key={c.id} cape={c} label={c.alias} selected={cape === c.id} active={c.id === active} onClick={() => setDress({ ...dress, cape: c.id })} />
              ))}
            </div>
          ) : (
            <p className="px-1 py-6 text-center text-meta text-white/60">{t("skins.no_capes")}</p>
          )}
        </div>
        <div className="flex items-center gap-2 border-t border-white/10 p-3">
          <Button size="sm" variant="ghost" onClick={() => nav({ to: "/skins" })}>
            {t("home.stage.skins_manage")}
          </Button>
          <div className="flex-1" />
          <Button size="sm" variant="primary" icon={<Check size={14} />} disabled={!changed || busy || !p.account} onClick={wear}>
            {t("home.stage.skins_wear")}
          </Button>
        </div>
      </aside>
    </div>
  );
}
