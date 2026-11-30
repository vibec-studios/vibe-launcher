import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Server } from "lucide-react";
import { api } from "@/lib/api";
import { qk } from "@/lib/queries";
import { formatRelative, imageSrc } from "@/lib/format";
import type { Instance, ServerEntry, World } from "@/lib/types";
import { DropdownItem, DropdownLabel } from "@/components/ui";
import { PixelBlock } from "@/components/instance/InstanceIcon";
import { supportsQuickPlay, useInstanceActions } from "@/components/instance/actions";
import { useT } from "@/i18n";

export function useResume(instance: Instance) {
  const quick = supportsQuickPlay(instance.mc_version) && !instance.bedrock;
  const worlds = useQuery({ queryKey: qk.worlds(instance.id), queryFn: () => api.worldsList(instance.id), enabled: quick });
  const servers = useQuery({ queryKey: ["servers", instance.id], queryFn: () => api.instanceServersList(instance.id), enabled: !instance.bedrock });
  return useMemo(() => {
    const recent = (worlds.data ?? []).filter((w) => w.last_played).sort((a, b) => (b.last_played ?? 0) - (a.last_played ?? 0)).slice(0, 3);
    const list = (servers.data ?? []).filter((s) => !s.hidden).slice(0, 2);
    return { worlds: recent, servers: list, any: recent.length + list.length > 0 };
  }, [worlds.data, servers.data]);
}

function Pic({ src, fallback }: { src: string | undefined; fallback: ReactNode }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-xs bg-surface2">
      {src && !failed ? <img src={src} alt="" draggable={false} onError={() => setFailed(true)} className="h-full w-full object-cover [image-rendering:pixelated]" /> : fallback}
    </span>
  );
}

function Line({ title, meta }: { title: string; meta: string }) {
  return (
    <span className="flex min-w-0 max-w-[260px] flex-col leading-tight">
      <span className="truncate font-medium text-text">{title}</span>
      <span className="truncate text-[11.5px] text-dim">{meta}</span>
    </span>
  );
}

export function ResumeItems({ instance, worlds, servers }: { instance: Instance; worlds: World[]; servers: ServerEntry[] }) {
  const t = useT();
  const { launch } = useInstanceActions();
  return (
    <>
      <DropdownLabel>{t("ipage.resume")}</DropdownLabel>
      {worlds.map((w) => (
        <DropdownItem key={w.folder} icon={<Pic src={imageSrc(w.icon)} fallback={<PixelBlock color="#5fbf4a" size={16} />} />} onSelect={() => void launch(instance, w.folder)}>
          <Line title={w.name} meta={w.last_played ? formatRelative(w.last_played) : ""} />
        </DropdownItem>
      ))}
      {servers.map((s) => (
        <DropdownItem
          key={s.ip}
          icon={<Pic src={s.icon ? `data:image/png;base64,${s.icon}` : undefined} fallback={<Server size={13} className="text-dim" />} />}
          onSelect={() => void launch(instance, null, s.ip)}
        >
          <Line title={s.name || s.ip} meta={s.ip} />
        </DropdownItem>
      ))}
    </>
  );
}
