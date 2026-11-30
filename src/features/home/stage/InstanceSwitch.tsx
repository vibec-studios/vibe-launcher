import { ChevronsUpDown } from "lucide-react";
import { create } from "zustand";
import { useT } from "@/i18n";

export const usePickedInstance = create<{ id: string | null; pick: (id: string) => void }>((set) => ({
  id: null,
  pick: (id) => set({ id }),
}));

export function SwitchButton({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <button
      onClick={onClick}
      aria-label={t("home.stage.switch")}
      title={t("home.stage.switch")}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-ctl bg-surface2 text-muted shadow-[inset_0_0_0_1px_var(--line-1)] transition-colors duration-150 hover:bg-surface3 hover:text-text"
    >
      <ChevronsUpDown size={17} />
    </button>
  );
}
