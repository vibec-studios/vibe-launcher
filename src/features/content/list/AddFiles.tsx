import { ChevronDown, FilePlus2, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Button, DropdownItem, DropdownMenu, SearchInput, toast } from "@/components/ui";
import { useT } from "@/i18n";
import type { ContentKind } from "@/lib/types";
import { kindExtensions } from "@/components/content/util";
import { addContentFiles } from "../addContentFiles";

export async function addFiles(id: string, kind: ContentKind, t: ReturnType<typeof useT>) {
  try {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const res = await open({
      multiple: true,
      title: t(`content.add_files.${kind}`),
      filters: [{ name: t(`content.kind.${kind}`), extensions: kindExtensions[kind] }],
    });
    const paths = Array.isArray(res) ? res : res ? [res] : [];
    await addContentFiles(id, kind, paths);
  } catch (e) {
    toast.error(e);
  }
}

export function AddFilesItems({ id, kinds }: { id: string; kinds: ContentKind[] }) {
  const t = useT();
  return (
    <>
      {kinds.map((k) => (
        <DropdownItem key={k} icon={<FilePlus2 size={14} />} onSelect={() => void addFiles(id, k, t)}>
          {t(`content.add_files.${k}`)} …
        </DropdownItem>
      ))}
    </>
  );
}

interface SearchRowProps {
  id: string;
  kinds: ContentKind[];
  text: string;
  setText: (v: string) => void;
  total: number;
  toDiscover: () => void;
  children?: ReactNode;
}

export function ContentSearchRow({ id, kinds, text, setText, total, toDiscover, children }: SearchRowProps) {
  const t = useT();
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 py-3">
      <SearchInput value={text} onChange={setText} placeholder={t("ipage.ct.search", { n: total })} className="min-w-[160px] max-w-[300px] flex-1" />
      {children}
      <div className="flex shrink-0 items-stretch">
        <Button variant="accent" data-tour="content-add" icon={<Plus size={16} />} className="rounded-r-none" onClick={toDiscover}>
          {t("content.add")}
        </Button>
        <DropdownMenu
          align="end"
          trigger={
            <button
              data-tour="content-add-files"
              aria-label={t("content.add_files_short")}
              title={t("content.add_files_short")}
              className="grid w-9 place-items-center rounded-r-ctl border-l border-black/15 bg-accent text-[var(--on-accent)] transition-[filter] hover:brightness-110"
            >
              <ChevronDown size={15} />
            </button>
          }
        >
          <AddFilesItems id={id} kinds={kinds} />
        </DropdownMenu>
      </div>
    </div>
  );
}
