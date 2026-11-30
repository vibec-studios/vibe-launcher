import { useSettings, useSystemInfo } from "@/lib/queries";
import type { LaunchHooks, WindowOptions } from "@/lib/types";
import { Input, NumberInput, SettingRow, SettingsCard, Switch, cn } from "@/components/ui";
import { useT } from "@/i18n";
import { useExpert } from "@/lib/simple-mode";
import { ExpertHint } from "@/features/simple/ExpertHint";
import type { TabProps } from "./types";
import { MoreOptions, Stat } from "./parts";

export const NO_HOOKS: LaunchHooks = { pre_launch: null, post_exit: null, wrapper: null };

const PRESETS = [
  { label: "720p", w: 1280, h: 720 },
  { label: "1080p", w: 1920, h: 1080 },
  { label: "1440p", w: 2560, h: 1440 },
];

// ------------------------------------------------------------------ Fenster & Start

export function LaunchTab({ d, update }: TabProps) {
  const t = useT();
  const showHooks = useExpert("launch-hooks");
  const { data: settings } = useSettings();
  const { data: sys } = useSystemInfo();
  const win = (p: Partial<WindowOptions>, delay = 0) => update({ window: { ...d.window, ...p } }, delay);
  const hooks = d.hooks ?? NO_HOOKS;
  const hook = (p: Partial<LaunchHooks>, delay = 700) => update({ hooks: { ...hooks, ...p } }, delay);
  const winOverride = d.window.width !== null || d.window.height !== null || d.window.fullscreen !== null;
  const win32 = (sys?.os ?? "").toLowerCase().startsWith("win");
  const vars = ["INST_ID", "INST_NAME", "INST_DIR", "INST_MC_DIR", "INST_MC_VER", "INST_LOADER", "INST_JAVA"].map((v) => (win32 ? `%${v}%` : `$${v}`));
  const w = d.window.width ?? settings?.game_width ?? 854;
  const h = d.window.height ?? settings?.game_height ?? 480;
  const full = d.window.fullscreen ?? settings?.fullscreen ?? false;
  const hooked = !!(hooks.pre_launch || hooks.post_exit || hooks.wrapper);
  const varsText = t("isd.hooks.vars", { vars: "\u0000" }).split("\u0000");
  return (
    <>
      <SettingsCard title={t("isettings.window")}>
        <div className="flex items-center gap-4 px-4 py-4">
          <Stat
            className="flex-1"
            label={t("isettings.window")}
            value={full ? t("settings.fullscreen") : `${w} × ${h}`}
            sub={winOverride ? t("isettings.window.custom") : t("isettings.window.global", { w: settings?.game_width ?? 0, h: settings?.game_height ?? 0 })}
          />
          <label className="flex shrink-0 items-center gap-2.5 text-[13px] font-medium text-muted">
            {t("isettings.override")}
            <Switch
              checked={winOverride}
              label={t("isettings.override")}
              onChange={(on) =>
                win(
                  on
                    ? { width: settings?.game_width ?? 1280, height: settings?.game_height ?? 720, fullscreen: settings?.fullscreen ?? false }
                    : { width: null, height: null, fullscreen: null },
                )
              }
            />
          </label>
        </div>
        {winOverride && (
          <>
            <SettingRow title={t("settings.resolution")} className="border-t">
              <div className="flex flex-wrap items-center gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => win({ width: p.w, height: p.h })}
                    className={cn(
                      "h-9 rounded-ctl px-3 text-[12.5px] font-semibold transition-colors",
                      d.window.width === p.w && d.window.height === p.h ? "bg-accent/15 text-accent" : "bg-white/[.04] text-muted hover:bg-white/[.07] hover:text-text",
                    )}
                  >
                    {p.label}
                  </button>
                ))}
                <span className="mx-1 h-5 w-px bg-line" />
                <NumberInput className="w-[110px]" value={d.window.width} min={320} max={7680} unit="px" onChange={(v) => win({ width: v })} aria-label="width" />
                <span className="text-dim">×</span>
                <NumberInput className="w-[110px]" value={d.window.height} min={240} max={4320} unit="px" onChange={(v) => win({ height: v })} aria-label="height" />
              </div>
            </SettingRow>
            <SettingRow title={t("settings.fullscreen")}>
              <Switch checked={!!d.window.fullscreen} onChange={(v) => win({ fullscreen: v })} label={t("settings.fullscreen")} />
            </SettingRow>
          </>
        )}
      </SettingsCard>

      <ExpertHint text={t("usab.expert.hooks")} />

      {showHooks && (
        <MoreOptions defaultOpen={hooked}>
          <SettingsCard title={t("isd.hooks")}>
            <SettingRow title={t("isd.hooks.pre")} description={t("isd.hooks.pre.desc")} stacked>
              <Input className="font-mono text-[12px]" value={hooks.pre_launch ?? ""} placeholder={win32 ? "backup.bat" : "./backup.sh"} onChange={(e) => hook({ pre_launch: e.target.value || null })} />
            </SettingRow>
            <SettingRow title={t("isd.hooks.post")} description={t("isd.hooks.post.desc")} stacked>
              <Input className="font-mono text-[12px]" value={hooks.post_exit ?? ""} onChange={(e) => hook({ post_exit: e.target.value || null })} />
            </SettingRow>
            <SettingRow
              title={t("isd.hooks.wrapper")}
              description={t("isd.hooks.wrapper.desc", { global: settings?.wrapper_command || t("isd.hooks.wrapper.none") })}
              stacked
            >
              <Input
                className="font-mono text-[12px]"
                value={hooks.wrapper ?? ""}
                placeholder={settings?.wrapper_command || "gamemoderun"}
                onChange={(e) => hook({ wrapper: e.target.value.trim() ? e.target.value : null })}
              />
            </SettingRow>
            <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-4 py-3 text-[12px] text-dim">
              <span>{varsText[0]}</span>
              {vars.map((v) => (
                <code key={v} className="rounded-xs bg-white/[.05] px-1.5 py-0.5 font-mono text-[11.5px] text-muted">
                  {v}
                </code>
              ))}
              <span>{varsText[1]}</span>
            </div>
          </SettingsCard>
        </MoreOptions>
      )}
    </>
  );
}
