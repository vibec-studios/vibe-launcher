import { call } from "./call";
import type * as T from "../types";

export const sandboxApi = {
  // ---------------------------------------------------------------- Mod-Sandbox + Token-Schutz
  sandboxStatus: () => call<T.SandboxStatus>("sandbox_status"),
  /** Öffnet die Windows-Administrator-Abfrage für lokale Verbindungen; true = danach freigegeben */
  sandboxAllowLoopback: () => call<boolean>("sandbox_allow_loopback"),
  /** null = Ordner darf freigegeben werden, sonst der Grund */
  sandboxFolderCheck: (path: string, write: boolean) => call<T.SandboxFolderProblem | null>("sandbox_folder_check", { path, write }),
};
