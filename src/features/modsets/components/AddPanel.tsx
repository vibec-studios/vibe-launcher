import { ClipboardPaste, FolderInput } from "lucide-react";
import { useMemo, useState } from "react";
import { Dialog, Tabs } from "@/components/ui";
import { useT } from "@/i18n";
import type { ProjectType } from "@/lib/types";
import { entryKey, type ModSetInfo } from "../api";
import { InstanceCandidatesList, InstancePicker } from "./InstanceCandidates";
import { addToSet, PasteList } from "./PasteList";

export type AddMode = "search" | "paste" | "instance";

export const TYPES: ProjectType[] = ["mod", "shader", "resourcepack", "datapack"];

export function InstanceAdd({ set }: { set: ModSetInfo }) {
  const t = useT();
  const [instanceId, setInstanceId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const keys = useMemo(() => new Set(set.entries.map(entryKey)), [set.entries]);
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <InstancePicker value={instanceId} onChange={setInstanceId} />
      {instanceId && (
        <InstanceCandidatesList
          key={instanceId}
          instanceId={instanceId}
          existing={keys}
          busy={busy}
          submitLabel={(n) => t("frominst.add_n", { n })}
          onSubmit={async (entries) => {
            setBusy(true);
            await addToSet(t, set.id, entries, set.entries.length);
            setBusy(false);
            setInstanceId(null);
          }}
        />
      )}
    </div>
  );
}

export function AddDialog({ set, mode, onMode, onClose }: { set: ModSetInfo; mode: Exclude<AddMode, "search"> | null; onMode: (m: Exclude<AddMode, "search">) => void; onClose: () => void }) {
  const t = useT();
  const keys = useMemo(() => new Set(set.entries.map(entryKey)), [set.entries]);
  return (
    <Dialog open={mode !== null} onOpenChange={(o) => !o && onClose()} title={t("sets.add")} size="xl">
      <div className="flex min-h-0 flex-col gap-4">
        <Tabs<Exclude<AddMode, "search">>
          value={mode ?? "paste"}
          onChange={onMode}
          className="h-9"
          items={[
            { value: "paste", label: t("sets.add.paste"), icon: <ClipboardPaste size={15} /> },
            { value: "instance", label: t("sets.add.instance"), icon: <FolderInput size={15} /> },
          ]}
        />
        {mode === "instance" ? <InstanceAdd set={set} /> : <PasteList existing={keys} onAdd={(entries) => addToSet(t, set.id, entries, set.entries.length)} />}
      </div>
    </Dialog>
  );
}
