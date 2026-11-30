import { MessageSquareWarning } from "lucide-react";
import { Button } from "@/components/ui";
import { useT } from "@/i18n";
import { openFeedback } from "./store";

/** „Problem melden“ (Absturzanzeige, Autofix): öffnet den Dialog mit Instanz + Logs. */
export function ReportProblemButton({ instanceId, source = "crash", size = "sm" }: { instanceId: string; source?: "crash" | "autofix"; size?: "sm" | "md" }) {
  const t = useT();
  return (
    <Button size={size} variant="subtle" icon={<MessageSquareWarning size={13} />} onClick={() => void openFeedback({ kind: "bug", instanceId, attachLogs: true, source })}>
      {t("fb.crash.report")}
    </Button>
  );
}
