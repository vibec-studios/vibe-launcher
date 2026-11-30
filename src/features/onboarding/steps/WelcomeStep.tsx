import { Check, ChevronDown } from "lucide-react";
import { DropdownMenu, cn, menuStyles } from "@/components/ui";
import * as DM from "@radix-ui/react-dropdown-menu";
import { patchSettings } from "@/lib/mode";
import { LANGUAGES, useLang, useT, type Lang } from "@/i18n";
import { PixelFlag } from "../components/PixelFlag";

export function WelcomeStep() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
  const setLang = (l: Lang) => {
    useLang.getState().setLang(l);
    patchSettings({ language: l }).catch(() => {});
  };
  return (
    <div className="flex flex-col gap-5">
      <h1 className="vl-onb-title font-display text-[26px] leading-tight text-text">{t("onb.welcome.title")}</h1>
      <DropdownMenu
        align="start"
        side="top"
        trigger={
          <button className="group flex h-12 w-full items-center gap-3 rounded-card bg-surface2 px-4 text-left shadow-[inset_0_0_0_1px_var(--line-1)] transition-colors duration-150 hover:bg-surface3 data-[state=open]:bg-surface3">
            <PixelFlag lang={current.code} size={24} />
            <span className="flex-1 text-[15px] font-semibold text-text">{current.name}</span>
            <ChevronDown size={16} className="text-muted transition-transform duration-150 group-data-[state=open]:rotate-180" />
          </button>
        }
      >
        {LANGUAGES.map((l) => (
          <DM.Item key={l.code} className={cn(menuStyles.item, "h-9 min-w-[280px] gap-3")} onSelect={() => setLang(l.code)}>
            <PixelFlag lang={l.code} size={20} />
            <span className="flex-1">{l.name}</span>
            {l.code === lang && <Check size={14} className="text-brand" />}
          </DM.Item>
        ))}
      </DropdownMenu>
    </div>
  );
}
