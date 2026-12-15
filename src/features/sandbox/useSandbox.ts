// Mod-Sandbox: Status-Abfrage, Standardwerte und Übersetzung der Ablehnungsgründe.
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { SandboxFolderProblem, SandboxSettings, Settings } from "@/lib/types";

export const SANDBOX_STATUS_KEY = ["sandbox-status"] as const;

export const DEFAULT_SANDBOX: SandboxSettings = { enabled: true, token_protection: true, folders: [] };

/** Sandbox-Einstellungen mit Standardwerten (ältere Backends liefern das Feld nicht). */
export function sandboxOf(s: Settings | undefined): SandboxSettings {
  return { ...DEFAULT_SANDBOX, ...s?.sandbox };
}

export function useSandboxStatus() {
  return useQuery({ queryKey: SANDBOX_STATUS_KEY, queryFn: api.sandboxStatus, staleTime: 60_000 });
}

const REASONS: readonly SandboxFolderProblem[] = ["system", "profile", "secrets", "launcher", "documents_write", "missing"];

/** i18n-Schlüssel für einen Ablehnungsgrund von `sandbox_folder_check`. */
export function reasonKey(r: string): string {
  return (REASONS as readonly string[]).includes(r) ? `sandbox.reason.${r}` : "sandbox.reason.unknown";
}

/** Gleicher Ordner? (Windows: Groß-/Kleinschreibung und Schrägstriche egal) */
export function samePath(a: string, b: string): boolean {
  const n = (p: string) => p.replace(/[\\/]+$/, "").replace(/\//g, "\\").toLowerCase();
  return n(a) === n(b);
}
