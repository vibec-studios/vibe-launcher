import type { LoaderKind } from "@/lib/types";
import { loaderNames } from "@/lib/format";
import { cn } from "@/components/ui";
import { LoaderLogo } from "@/features/home/stage/LoaderLogo";
import { LOADERS } from "@/components/instance/VersionPicker";
import { useT } from "@/i18n";

// ------------------------------------------------------------------ Loader-Kacheln

export function LoaderCards({ value, onChange }: { value: LoaderKind | null; onChange: (l: LoaderKind) => void }) {
  const t = useT();
  return (
    <div className="grid grid-cols-5 gap-2 max-[680px]:grid-cols-3" role="radiogroup" aria-label={t("newinst.loader")}>
      {LOADERS.map((l) => {
        const on = l === value;
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={on}
            title={t(`newinst.loader.${l}`)}
            onClick={() => onChange(l)}
            className={cn(
              "group flex flex-col items-center gap-3 rounded-card px-3 py-6 transition-colors duration-100",
              on ? "bg-surface3 shadow-[inset_0_0_0_1.5px_var(--accent)]" : "bg-surface2 hover:bg-surface3",
            )}
          >
            <span className="grid h-14 w-14 place-items-center transition-transform duration-150 group-hover:scale-105">
              <LoaderLogo loader={l} size={46} />
            </span>
            <span className={cn("text-[14px] font-semibold", on ? "text-text" : "text-muted group-hover:text-text")}>{loaderNames[l]}</span>
          </button>
        );
      })}
    </div>
  );
}
