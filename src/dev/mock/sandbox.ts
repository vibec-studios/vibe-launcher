// Mock: Mod-Sandbox (Status, Freigabe lokaler Verbindungen, Ordnerprüfung).
// Screenshots: localStorage vl.mock.sandbox = unsupported (macOS/Linux) | granted (Freigabe schon erteilt) | deny (Abfrage abgebrochen)
import type { Handlers } from "./util";

const flag = () => {
  try {
    return localStorage.getItem("vl.mock.sandbox");
  } catch {
    return null;
  }
};

let loopback = flag() === "granted";

export default {
  sandbox_status: () => (flag() === "unsupported" ? { supported: false, loopback: null } : { supported: true, loopback }),
  sandbox_allow_loopback: async () => {
    await new Promise((r) => setTimeout(r, 1500));
    if (flag() !== "deny") loopback = true;
    return loopback;
  },
  sandbox_folder_check: ({ path, write }) => {
    const p = String(path).replace(/\//g, "\\").toLowerCase().replace(/\\+$/, "");
    if (/^c:(\\windows|\\program files)/.test(p) || p === "c:") return "system";
    if (/^c:\\users\\[^\\]+$/.test(p)) return "profile";
    if (p.includes("appdata") && /(discord|google|mozilla|microsoft\\edge|\.minecraft\\launcher_accounts)/.test(p)) return "secrets";
    if (p.includes("vibelauncher")) return "launcher";
    if (write && /\\(documents|desktop|downloads)$/.test(p)) return "documents_write";
    if (p.includes("gibtsnicht")) return "missing";
    return null;
  },
} satisfies Handlers;
