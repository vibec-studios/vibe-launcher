import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "./Button";
import { DropdownMenu } from "./Menu";
import { cn } from "./cn";

const TONE = {
  primary: "bg-brand text-[var(--ui-on-accent)]",
  accent: "bg-accent text-[var(--on-accent)]",
};

export function SplitButton({
  variant = "primary",
  icon,
  label,
  onClick,
  menuLabel,
  menu,
  tour,
  menuTour,
}: {
  variant?: "primary" | "accent";
  icon?: ReactNode;
  label: ReactNode;
  onClick: () => void;
  menuLabel: string;
  menu: ReactNode;
  tour?: string;
  menuTour?: string;
}) {
  return (
    <div className="flex shrink-0 items-stretch">
      <Button variant={variant} data-tour={tour} icon={icon} className="rounded-r-none" onClick={onClick}>
        {label}
      </Button>
      <DropdownMenu
        align="end"
        trigger={
          <button
            data-tour={menuTour}
            aria-label={menuLabel}
            title={menuLabel}
            className={cn("grid w-9 place-items-center rounded-r-ctl border-l border-black/15 transition-[filter] hover:brightness-110", TONE[variant])}
          >
            <ChevronDown size={15} />
          </button>
        }
      >
        {menu}
      </DropdownMenu>
    </div>
  );
}
