// Einstellungen → Sicherheit: Mod-Sandbox (Windows-AppContainer), Token-Schutz, einmalige Freigabe lokaler
// Verbindungen, freigegebene Ordner (Expert) und Hinweise zu den Einschränkungen.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Info, TriangleAlert } from "lucide-react";
import { Button, SettingRow, SettingsCard, Switch, Tag, confirm, toast } from "@/components/ui";
import { useT } from "@/i18n";
import { api } from "@/lib/api";
import { useExpert } from "@/lib/simple-mode";
import type { SandboxSettings, SandboxStatus } from "@/lib/types";
import type { TabProps } from "@/features/settings/types";
import { SandboxFolders } from "./SandboxFolders";
import { SANDBOX_STATUS_KEY, sandboxOf, useSandboxStatus } from "./useSandbox";

const LIMITS = ["realms", "discord", "drop", "home"] as const;

export function SecurityTab({ s, update }: TabProps) {
  const t = useT();
  const status = useSandboxStatus();
  const folders = useExpert("sandbox-folders");
  const sb = sandboxOf(s);
  const supported = status.data?.supported ?? true;
  const set = (p: Partial<SandboxSettings>) => update({ sandbox: { ...sb, ...p } });

  const toggle = async (key: "enabled" | "token_protection", on: boolean) => {
    if (!on) {
      const ok = await confirm({
        title: t(key === "enabled" ? "sandbox.off.confirm" : "sandbox.token.off.confirm"),
        text: t(key === "enabled" ? "sandbox.off.confirm.text" : "sandbox.token.off.confirm.text"),
        confirmLabel: t("sandbox.off.yes"),
        danger: true,
      });
      if (!ok) return;
    }
    set({ [key]: on });
  };

  return (
    <>
      <SettingsCard title={t("sandbox.card")}>
        <SettingRow
          title={
            <span className="flex items-center gap-2">
              {t("sandbox.enabled")}
              {status.data && !supported && <Tag>{t("sandbox.windows_only")}</Tag>}
            </span>
          }
          description={supported ? t("sandbox.enabled.desc") : t("sandbox.unsupported")}
        >
          <Switch checked={sb.enabled && supported} disabled={!supported} onChange={(on) => void toggle("enabled", on)} label={t("sandbox.enabled")} />
        </SettingRow>
        <SettingRow title={t("sandbox.token")} description={t("sandbox.token.desc")}>
          <Switch checked={sb.token_protection} onChange={(on) => void toggle("token_protection", on)} label={t("sandbox.token")} />
        </SettingRow>
        {supported && sb.enabled && status.data?.loopback != null && <LoopbackRow granted={status.data.loopback} />}
      </SettingsCard>

      <Warning text={t("sandbox.warn")} />

      {folders && supported && <SandboxFolders sb={sb} active={sb.enabled} onChange={(f) => set({ folders: f })} />}

      <SettingsCard title={t("sandbox.limits")}>
        <ul className="flex flex-col gap-2 px-4 py-3.5">
          {LIMITS.filter((k) => supported || k === "realms").map((k) => (
            <li key={k} className="flex gap-2.5 text-[12.5px] leading-relaxed text-muted">
              <Info size={14} className="mt-0.5 shrink-0 text-dim" />
              <span>{t(`sandbox.limit.${k}`)}</span>
            </li>
          ))}
        </ul>
      </SettingsCard>
    </>
  );
}

function LoopbackRow({ granted }: { granted: boolean }) {
  const t = useT();
  const qc = useQueryClient();
  const allow = useMutation({
    mutationFn: api.sandboxAllowLoopback,
    onSuccess: (ok) => {
      qc.setQueryData<SandboxStatus>(SANDBOX_STATUS_KEY, (old) => (old ? { ...old, loopback: ok } : old));
      if (ok) toast.success(t("sandbox.loopback.done"));
      else toast.info(t("sandbox.loopback.denied"), t("sandbox.loopback.denied.text"));
    },
    onError: (e) => toast.error(e),
  });
  return (
    <SettingRow title={t("sandbox.loopback")} description={t("sandbox.loopback.desc")}>
      {granted ? (
        <Tag className="gap-1 text-ok">
          <Check size={12} />
          {t("sandbox.loopback.granted")}
        </Tag>
      ) : (
        <Button size="sm" variant="ghost" loading={allow.isPending} onClick={() => allow.mutate()}>
          {allow.isPending ? t("sandbox.loopback.pending") : t("sandbox.loopback.allow")}
        </Button>
      )}
    </SettingRow>
  );
}

export function Warning({ text }: { text: string }) {
  return (
    <div className="flex gap-3 rounded-card bg-warn/10 px-4 py-3">
      <TriangleAlert size={16} className="mt-0.5 shrink-0 text-warn" />
      <p className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-text">{text}</p>
    </div>
  );
}
