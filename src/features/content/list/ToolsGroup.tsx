import { RefreshCw } from "lucide-react";
import { Button, Spinner } from "@/components/ui";
import { useT } from "@/i18n";
import type { ContentItem, TaskInfo } from "@/lib/types";
import { RefreshButton } from "@/features/instances/RefreshButton";
import { ModSetsMenu } from "../ModSetsMenu";
import { GroupsMenu } from "../organize/GroupsMenu";

interface Props {
  id: string;
  simple: boolean;
  all: ContentItem[];
  selItems: ContentItem[];
  updatesAll: number;
  updTask: TaskInfo | undefined;
  updateAll: () => void;
  setEnabled: (items: ContentItem[], enabled: boolean) => void;
}

export function ToolsGroup({ id, simple, all, selItems, updatesAll, updTask, updateAll, setEnabled }: Props) {
  const t = useT();
  const updatesRunning = updTask?.status === "running";
  return (
    // Rechte Gruppe bleibt zusammen und rechtsbündig, auch wenn die Zeile umbricht
    <div className="ml-auto flex shrink-0 items-center gap-0.5">
      {updatesAll > 0 && (
        <Button
          size="sm"
          variant="subtle"
          data-tour="content-update"
          className="px-2.5 text-accent hover:bg-accent hover:text-[var(--on-accent)]"
          icon={updatesRunning ? <Spinner size={12} /> : <RefreshCw size={14} />}
          disabled={updatesRunning}
          onClick={updateAll}
        >
          {updatesRunning && updTask?.progress != null ? `${Math.round(updTask.progress * 100)}%` : t(simple ? "ipage.ct.update_all" : "ipage.update_n", { n: updatesAll })}
        </Button>
      )}
      <RefreshButton instanceId={id} iconOnly />
      <GroupsMenu instanceId={id} items={all} selected={selItems} setEnabled={setEnabled} labelClassName="hidden" />
      <ModSetsMenu instanceId={id} labelClassName="hidden" />
    </div>
  );
}
