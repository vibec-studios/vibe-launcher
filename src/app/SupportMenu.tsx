import { useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronDown, LifeBuoy, MessageSquareWarning, Ticket } from "lucide-react";
import { DropdownItem, DropdownMenu, cn } from "@/components/ui";
import { useT } from "@/i18n";
import { openFeedback } from "@/features/feedback/store";
import { attentionCount, useTickets } from "@/features/tickets/store";

export function SupportMenu() {
  const t = useT();
  const nav = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const instId = path.startsWith("/instances/") ? decodeURIComponent(path.split("/")[2] ?? "") : null;
  const known = useTickets((s) => s.local.length > 0 || Object.keys(s.items).length > 0);
  const badge = useTickets((s) => attentionCount(s.items));
  return (
    <DropdownMenu
      align="end"
      trigger={
        <button
          data-tour="feedback"
          data-testid="support-open"
          className={cn(
            "group relative flex h-8 items-center gap-1.5 rounded-ctl pl-2 pr-1.5 text-[13px] font-medium text-muted transition-colors duration-100",
            "hover:bg-white/[.06] hover:text-text data-[state=open]:bg-white/[.08] data-[state=open]:text-text",
          )}
        >
          <LifeBuoy size={15} />
          {t("support.button")}
          <ChevronDown size={13} className="text-dim transition-transform duration-150 group-data-[state=open]:rotate-180" />
          {badge > 0 && <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-dot bg-brand" />}
        </button>
      }
    >
      <DropdownItem icon={<MessageSquareWarning size={14} />} onSelect={() => void openFeedback({ source: "button", ...(instId ? { instanceId: instId } : {}) })}>
        {t("fb.button")}
      </DropdownItem>
      {known && (
        <DropdownItem icon={<Ticket size={14} />} shortcut={badge ? String(badge) : undefined} onSelect={() => void nav({ to: "/tickets" })}>
          {t("tk.button")}
        </DropdownItem>
      )}
    </DropdownMenu>
  );
}
