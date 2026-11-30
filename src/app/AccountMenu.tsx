// Konto-Menü oben rechts in der Titelleiste: angemeldete Konten (wechseln, entfernen) und Konto hinzufügen.
import * as DM from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, Plus, Trash2, UserRound } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { qk, queryClient, useAccounts } from "@/lib/queries";
import { DropdownItem, DropdownSeparator, Tooltip, cn, confirm, menuStyles, toast } from "@/components/ui";
import { useT } from "@/i18n";
import { PlayerHead } from "@/components/PlayerHead";
import { MsaDialog } from "@/features/accounts/MsaDialog";
import { useVibe } from "@/lib/vibe";
import { useSocial } from "@/features/social/service";
import type { Account } from "@/lib/types";

/** Farbe des Vibe-Status-Punkts (null = kein Punkt). */
function useVibeDot() {
  const vibe = useVibe();
  const conn = useSocial((s) => s.conn);
  const on = vibe.enabled && conn !== "off" && conn !== "no_account";
  const dot = conn === "ready" ? "bg-ok" : conn === "no_access" ? "bg-dim" : conn === "reconnecting" || conn === "connecting" || conn === "logging_in" ? "bg-warn" : conn === "offline" ? "bg-danger" : null;
  return { on, conn, dot: on ? dot : null };
}

async function remove(a: Account, t: ReturnType<typeof useT>) {
  const ok = await confirm({
    title: t("accounts.remove_title", { name: a.username }),
    text: t("accounts.remove_text"),
    confirmLabel: t("acct.remove"),
    danger: true,
  });
  if (!ok) return;
  api
    .accountRemove(a.id)
    .then(() => queryClient.invalidateQueries({ queryKey: qk.accounts }))
    .catch((e) => toast.error(e, t("accounts.error.remove")));
}

export function AccountMenu() {
  const t = useT();
  const { data: accounts = [], isPending } = useAccounts();
  // Solange die Konten laden: neutraler Platzhalter statt kurz „Mit Microsoft anmelden“
  const loading = isPending && !accounts.length;
  const active = accounts.find((a) => a.active) ?? accounts[0];
  const ordered = active ? [active, ...accounts.filter((a) => a.id !== active.id)] : accounts;
  const [msa, setMsa] = useState(false);
  const vibe = useVibeDot();

  return (
    <>
      <DM.Root modal={false}>
        <Tooltip content={t("acct.menu")} side="bottom">
          <DM.Trigger asChild>
            <button
              data-tour="account"
              aria-label={active ? `${t("acct.menu")}: ${active.username}` : t("acct.menu")}
              className={cn(
                "group relative flex h-8 max-w-[200px] shrink-0 items-center gap-2 rounded-ctl pl-1 pr-1.5 text-muted transition-colors duration-100",
                "hover:bg-white/[.06] hover:text-text data-[state=open]:bg-white/[.08] data-[state=open]:text-text",
              )}
            >
              <span className="relative shrink-0">
                {active ? (
                  <PlayerHead uuid={active.uuid} name={active.username} size={24} />
                ) : loading ? (
                  <span className="skeleton block h-6 w-6" />
                ) : (
                  <span className="grid h-6 w-6 place-items-center bg-white/[.06]">
                    <UserRound size={15} />
                  </span>
                )}
                {active?.needs_relogin && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-dot border-2 border-[var(--tone-frame)] bg-warn" />}
                {vibe.dot && <span className={cn("absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-dot border-2 border-[var(--tone-frame)]", vibe.dot)} aria-hidden />}
              </span>
              {loading ? (
                <span className="skeleton block h-3 w-16 max-[860px]:hidden" />
              ) : (
                <span className="min-w-0 truncate text-[13px] font-semibold text-text max-[860px]:hidden">{active ? active.username : t("acct.sign_in_short")}</span>
              )}
              <ChevronDown size={14} className="shrink-0 text-dim transition-transform duration-150 group-data-[state=open]:rotate-180" />
            </button>
          </DM.Trigger>
        </Tooltip>
        <DM.Portal>
          <DM.Content className={cn(menuStyles.panel, "w-[260px]")} align="end" side="bottom" sideOffset={6} collisionPadding={8}>
            {ordered.map((a) => (
              <div key={a.id} className="group/row flex items-center gap-1">
                <DM.Item
                  className={cn(menuStyles.item, "min-w-0 flex-1", a.active && "bg-white/[.05]")}
                  style={{ height: 44 }}
                  onSelect={() => !a.active && api.accountSetActive(a.id).catch((e) => toast.error(e))}
                >
                  <PlayerHead uuid={a.uuid} name={a.username} size={26} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-[13px] font-semibold text-text">{a.username}</span>
                    <span className={cn("block truncate text-[11.5px]", a.needs_relogin ? "text-warn" : a.active ? "text-ok" : "text-dim")}>
                      {a.needs_relogin ? t("accounts.needs_relogin") : a.active ? t("accounts.active") : t("acct.microsoft")}
                    </span>
                  </span>
                  {a.active && <Check size={14} className="shrink-0 text-ok" />}
                </DM.Item>
                <Tooltip content={t("acct.remove")} side="left">
                  <button
                    onClick={() => void remove(a, t)}
                    aria-label={`${t("acct.remove")}: ${a.username}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-ctl text-dim transition-colors duration-100 hover:bg-danger/15 hover:text-danger"
                  >
                    <Trash2 size={14} />
                  </button>
                </Tooltip>
              </div>
            ))}
            {ordered.length > 0 && <DropdownSeparator />}
            <DropdownItem icon={<Plus size={15} />} onSelect={() => setMsa(true)}>
              {ordered.length ? t("acct.add") : t("acct.sign_in")}
            </DropdownItem>
          </DM.Content>
        </DM.Portal>
      </DM.Root>
      <MsaDialog open={msa} onOpenChange={setMsa} />
    </>
  );
}
