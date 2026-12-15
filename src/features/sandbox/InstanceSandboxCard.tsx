// Instanz-Einstellungen → Erweitert: Mod-Sandbox für diese Instanz abweichend von der globalen Einstellung.
// Nur sichtbar, wenn die Sandbox auf diesem Betriebssystem verfügbar ist.
import { Select, SettingRow, SettingsCard, confirm } from "@/components/ui";
import { useT } from "@/i18n";
import { useSettings } from "@/lib/queries";
import type { Instance, InstancePatch } from "@/lib/types";
import { sandboxOf, useSandboxStatus } from "./useSandbox";

type Mode = "global" | "on" | "off";

export function InstanceSandboxCard({ d, update }: { d: Instance; update: (p: InstancePatch, delay?: number) => void }) {
  const t = useT();
  const { data: settings } = useSettings();
  const status = useSandboxStatus();
  if (!status.data?.supported) return null;
  const global = sandboxOf(settings).enabled;
  const value: Mode = d.java.sandbox == null ? "global" : d.java.sandbox ? "on" : "off";

  const change = async (v: Mode) => {
    const next = v === "global" ? null : v === "on";
    const effectiveOff = next === false || (next === null && !global);
    const wasOn = d.java.sandbox ?? global;
    if (effectiveOff && wasOn) {
      const ok = await confirm({ title: t("sandbox.off.confirm"), text: t("sandbox.off.confirm.text"), confirmLabel: t("sandbox.off.yes"), danger: true });
      if (!ok) return;
    }
    update({ java: { ...d.java, sandbox: next } });
  };

  return (
    <SettingsCard title={t("isettings.sandbox.card")}>
      <SettingRow title={t("isettings.sandbox")} description={t("isettings.sandbox.desc")}>
        <div className="w-[200px]">
          <Select<Mode>
            size="sm"
            value={value}
            onChange={(v) => void change(v)}
            options={[
              { value: "global", label: t("isettings.sandbox.global", { state: t(global ? "isettings.sandbox.on" : "isettings.sandbox.off") }) },
              { value: "on", label: t("isettings.sandbox.on") },
              { value: "off", label: t("isettings.sandbox.off") },
            ]}
          />
        </div>
      </SettingRow>
    </SettingsCard>
  );
}
