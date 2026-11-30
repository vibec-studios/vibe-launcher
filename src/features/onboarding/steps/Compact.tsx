import { useEffect, useRef, useState, type ReactNode } from "react";
import { Code2, Gamepad2, LogIn } from "lucide-react";
import { Button, cn, toast } from "@/components/ui";
import { PlayerHead } from "@/components/PlayerHead";
import { useAccounts, useSettings } from "@/lib/queries";
import { patchSettings, setMode, useMode, type UiMode } from "@/lib/mode";
import { MsaDialog } from "@/features/accounts/MsaDialog";
import { joinWaitlist } from "@/features/access/actions";
import { useKnownApproved } from "@/features/access/hooks";
import { useVibeAccess } from "@/features/access/store";
import { useT } from "@/i18n";

export function Title({ children }: { children: ReactNode }) {
  return <h1 className="vl-onb-title font-display text-[24px] leading-tight text-text">{children}</h1>;
}

export function AccountPick() {
  const t = useT();
  const { data: accounts = [] } = useAccounts();
  const [msa, setMsa] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <Title>{t("onb2.account.title")}</Title>
      {accounts.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {accounts.map((a) => (
            <span key={a.id} className="flex h-11 items-center gap-2.5 rounded-card bg-surface2 pl-1.5 pr-3.5 shadow-[inset_0_0_0_1px_var(--line-1)]">
              <PlayerHead uuid={a.uuid} name={a.username} size={30} />
              <span className="text-[14px] font-semibold text-text">{a.username}</span>
            </span>
          ))}
        </div>
      )}
      <Button variant={accounts.length ? "ghost" : "primary"} size={accounts.length ? "md" : "lg"} className="self-start" icon={<LogIn size={15} />} onClick={() => setMsa(true)}>
        {accounts.length ? t("onb2.account.add") : t("accounts.empty.cta")}
      </Button>
      <MsaDialog open={msa} onOpenChange={setMsa} />
    </div>
  );
}

function Pick({ on, onClick, icon, label }: { on: boolean; onClick: () => void; icon: ReactNode; label: string }) {
  return (
    <button
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "flex h-[86px] flex-1 flex-col items-center justify-center gap-2 rounded-card text-[14px] font-semibold transition-[background-color,box-shadow,color] duration-150",
        on ? "bg-surface3 text-text shadow-[inset_0_0_0_2px_var(--ui-accent)]" : "bg-surface2 text-muted hover:bg-surface3 hover:text-text",
      )}
    >
      <span className={on ? "text-brand" : ""}>{icon}</span>
      {label}
    </button>
  );
}

export function ModePick() {
  const t = useT();
  const mode = useMode();
  const pick = (m: UiMode) => setMode(m).catch((e) => toast.error(e));
  return (
    <div className="flex flex-col gap-4">
      <Title>{t("onb2.mode.title")}</Title>
      <div className="flex gap-2.5" role="radiogroup">
        <Pick on={mode === "simple"} onClick={() => pick("simple")} icon={<Gamepad2 size={24} />} label={t("onb2.mode.casual")} />
        <Pick on={mode === "expert"} onClick={() => pick("expert")} icon={<Code2 size={24} />} label={t("onb2.mode.expert")} />
      </div>
    </div>
  );
}

export function VibePick() {
  const t = useT();
  const s = useSettings().data;
  const on = !!s?.vibe.enabled;
  const set = (enabled: boolean) => s && patchSettings({ vibe: { ...s.vibe, enabled } }).catch((e) => toast.error(e));
  const knownOk = useKnownApproved();
  const join = useRef(false);
  join.current = on && !knownOk;
  useEffect(
    () => () => {
      const st = useVibeAccess.getState().status;
      if (join.current && st !== "waitlist" && st !== "approved") joinWaitlist().catch(() => {});
    },
    [],
  );
  return (
    <div className="flex flex-col gap-4">
      <Title>{t("onb2.vibe.title")}</Title>
      <button
        role="switch"
        aria-checked={on}
        onClick={() => set(!on)}
        className="flex h-14 items-center gap-3 rounded-card bg-surface2 px-4 text-left shadow-[inset_0_0_0_1px_var(--line-1)] transition-colors duration-150 hover:bg-surface3"
      >
        <span className="flex-1 text-[15px] font-semibold text-text">{t("onb2.vibe.toggle")}</span>
        <span className={cn("relative h-6 w-11 rounded-pill transition-colors duration-200", on ? "bg-brand" : "bg-white/15")}>
          <span className={cn("absolute top-1 h-4 w-4 rounded-pill bg-white transition-[left] duration-200", on ? "left-6" : "left-1")} />
        </span>
      </button>
    </div>
  );
}
