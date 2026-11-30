import { useState, type ReactNode } from "react";
import { loaderNames } from "@/lib/format";
import { PixelIcon, cn } from "@/components/ui";
import { ArrowLeft, ChevronRight, X } from "lucide-react";
import { useT } from "@/i18n";
import { LoaderGrid, VersionStep, type LoaderChoice } from "./CreateNew";
import { ExternalImport, FileImport } from "./CreateImport";
import type { ExternalLauncher } from "@/lib/types";
import { LauncherApps, LauncherAppIcon } from "./LauncherApps";
import { LauncherDetail } from "./LauncherDetail";

export type CreateStep = "choose" | "new" | "version" | "import" | "file" | "launcher" | "launcher-detail" | "folder";

const MOTIF = { file: "import_file", launcher: "import_launcher", folder: "folder" } as const;

function Head({ title, icon, onBack, onClose }: { title: string; icon?: ReactNode; onBack?: () => void; onClose: () => void }) {
  const t = useT();
  const btn = "grid h-8 w-8 shrink-0 place-items-center rounded-ctl text-muted transition-colors duration-100 hover:bg-white/10 hover:text-text";
  return (
    <div className="mb-3 flex items-center gap-1.5">
      {onBack && (
        <button aria-label={t("common.back")} onClick={onBack} className={btn}>
          <ArrowLeft size={16} />
        </button>
      )}
      {icon && <span className="grid shrink-0 place-items-center pl-1">{icon}</span>}
      <h2 className="min-w-0 flex-1 truncate pl-1 text-[15px] font-semibold text-text">{title}</h2>
      <button aria-label={t("common.close")} onClick={onClose} className={btn}>
        <X size={16} />
      </button>
    </div>
  );
}

function Option({ icon, title, text, onClick, wide }: { icon: ReactNode; title: string; text: string; onClick: () => void; wide?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("group flex items-center gap-3 rounded-card bg-surface2 p-3 text-left shadow-[inset_0_0_0_1px_var(--line-1)] transition-colors duration-150 hover:bg-surface3", wide ? "w-full" : "w-[250px]")}
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-ctl bg-[color-mix(in_srgb,var(--ui-accent)_18%,transparent)] [--pi-accent:var(--ui-accent)] [--pi-ink:var(--text-1)]">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-text">{title}</span>
        <span className="block text-[12px] leading-snug text-muted">{text}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-dim transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-text" />
    </button>
  );
}

export function SwitchPanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="p-3.5">
      <Head title={title} onClose={onClose} />
      {children}
    </div>
  );
}

export function CreateFlow({ step: asked, onStep, onBack, onClose }: { step: CreateStep; onStep: (s: CreateStep) => void; onBack: () => void; onClose: () => void }) {
  const t = useT();
  const [choice, setChoice] = useState<LoaderChoice>({ kind: "fabric", pack: null });
  const [launcher, setLauncher] = useState<ExternalLauncher | null>(null);
  const [extra, setExtra] = useState<ExternalLauncher[]>([]);
  const step = asked === "launcher-detail" && !launcher ? "launcher" : asked;
  return (
    <div className="p-3.5">
      {step === "choose" && (
        <>
          <Head title={t("home.stage.create")} onClose={onClose} />
          <div className="flex gap-2.5">
            <Option icon={<PixelIcon name="instance_new" size={32} />} title={t("inst.new")} text={t("home.create.new_desc")} onClick={() => onStep("new")} />
            <Option icon={<PixelIcon name="instance_import" size={32} />} title={t("home.action.import")} text={t("home.create.import_desc")} onClick={() => onStep("import")} />
          </div>
        </>
      )}
      {step === "new" && (
        <>
          <Head title={t("inst.new")} onBack={onBack} onClose={onClose} />
          <LoaderGrid
            onPick={(c) => {
              setChoice(c);
              onStep("version");
            }}
          />
        </>
      )}
      {step === "version" && (
        <>
          <Head title={`${t("inst.new")} · ${choice.pack?.name ?? loaderNames[choice.kind]}`} onBack={onBack} onClose={onClose} />
          <VersionStep choice={choice} onDone={onClose} />
        </>
      )}
      {step === "import" && (
        <>
          <Head title={t("home.action.import")} onBack={onBack} onClose={onClose} />
          <div className="flex w-[460px] max-w-full flex-col gap-2">
            {(["file", "launcher", "folder"] as const).map((m) => (
              <Option
                key={m}
                wide
                icon={<PixelIcon name={MOTIF[m]} size={32} />}
                title={t(`import.source.${m}`)}
                text={t(`import.source.${m}.desc`)}
                onClick={() => onStep(m)}
              />
            ))}
          </div>
        </>
      )}
      {step === "file" && (
        <>
          <Head title={t("import.source.file")} onBack={onBack} onClose={onClose} />
          <FileImport onDone={onClose} />
        </>
      )}
      {step === "launcher" && (
        <>
          <Head title={t("import.source.launcher")} onBack={onBack} onClose={onClose} />
          <LauncherApps
            extra={extra}
            onExtra={(l) => setExtra((e) => [...e.filter((x) => x.path !== l.path), l])}
            onOpen={(l) => {
              setLauncher(l);
              onStep("launcher-detail");
            }}
          />
        </>
      )}
      {step === "launcher-detail" && launcher && (
        <>
          <Head title={launcher.name} icon={<LauncherAppIcon kind={launcher.id} size={22} />} onBack={onBack} onClose={onClose} />
          <LauncherDetail launcher={launcher} onDone={onClose} />
        </>
      )}
      {step === "folder" && (
        <>
          <Head title={t("import.source.folder")} onBack={onBack} onClose={onClose} />
          <ExternalImport folder onDone={onClose} />
        </>
      )}
    </div>
  );
}
