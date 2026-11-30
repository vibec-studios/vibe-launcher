import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAccounts } from "@/lib/queries";
import type { SkinVariant } from "@/lib/types";
import { skq } from "@/features/skins/library";

const DEFAULT_SKIN = "https://mc-heads.net/skin/MHF_Steve";

export function usePlayer() {
  const accountsQ = useAccounts();
  const accounts = accountsQ.data ?? [];
  const account = accounts.find((a) => a.active) ?? accounts[0] ?? null;
  const id = account?.id ?? null;
  const profileQ = useQuery({
    queryKey: skq.profile(id ?? "-"),
    queryFn: () => api.skinsProfile(id),
    enabled: !!id && !account?.needs_relogin,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const profile = id && profileQ.data?.account_id === id ? profileQ.data : undefined;
  const cape = profile?.capes.find((c) => c.state === "ACTIVE")?.data_url ?? null;
  const own = profile?.skin?.data_url ?? null;
  const waiting = accountsQ.isPending || (!!id && !account?.needs_relogin && profileQ.isPending);
  const variant: SkinVariant = profile?.skin?.variant ?? "classic";
  return {
    account,
    name: account?.username ?? null,
    skin: waiting ? null : (own ?? account?.skin_url ?? DEFAULT_SKIN),
    variant,
    cape,
    capes: profile?.capes ?? [],
    waiting,
    needsLogin: !account || account.needs_relogin,
  };
}
