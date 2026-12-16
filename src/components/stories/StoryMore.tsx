import { useState } from "react";
import { File as FileIcon, FileImage, FilePlay } from "lucide-react";
import type { FileRef } from "@/types/stories";
import { PanelSection } from "./PanelSection";
import { TAP } from "./controls";

import { Tip } from "./Tip";
/** A file's kind, as its icon. */
function FileKind({ kind }: { kind: FileRef["kind"] }) {
  const props = { size: 20, strokeWidth: 1.75 } as const;
  return kind === "image" ? <FileImage {...props} /> : kind === "video" ? <FilePlay {...props} /> : <FileIcon {...props} />;
}

// Files, the last part of the Output (Shubham, 26 Nov: the old story page's Files, kept small): what was attached in
// the chat after the story was written; a file opens the message it came with. Drawn as what they are (Shubham, 30 Nov:
// every card its own look): a grid of thumbnails, a picture as itself, anything else as its kind and extension.

const SHOWN = 6;

/** "PDF", "MP4": a file's extension, short, for its tile. */
const extOf = (name: string) => (name.includes(".") ? (name.split(".").pop() ?? "").slice(0, 4).toUpperCase() : "");

export interface ChatFile {
  key: string;
  /** The message it was attached to. */
  entryId: string;
  file: FileRef;
}

/** `boxed`: from 1024 px, a white box of its own that folds, like the other parts. */
export function FilesSection({ files, onOpen, boxed }: { files: ChatFile[]; onOpen: (entryId: string) => void; boxed?: boolean }) {
  const [all, setAll] = useState(false);
  if (files.length === 0) return null;
  const shown = all ? files : files.slice(0, SHOWN);
  return (
    <PanelSection id="files" title="Files" count={files.length > 1 ? files.length : undefined} boxed={boxed}>
      <div className="mt-1.5 grid grid-cols-3 gap-2">
        {shown.map(({ key, entryId, file }) => (
          <Tip key={key} label={`${file.name} · see it in the chat`}>
            <button
              type="button"
              onClick={() => onOpen(entryId)}
              className="group flex w-full min-w-0 flex-col gap-1.5 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {file.preview ? (
                <img
                  src={file.preview}
                  alt=""
                  width={96}
                  height={96}
                  className="aspect-square w-full rounded-xl object-cover ring-1 ring-border transition-[filter] duration-(--duration-instant) group-hover:brightness-95"
                />
              ) : (
                <span aria-hidden="true" className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-xl bg-field text-muted-foreground transition-colors duration-(--duration-instant) group-hover:bg-field-hover">
                  <FileKind kind={file.kind} />
                  {extOf(file.name) && <span className="font-mono text-xs font-medium">{extOf(file.name)}</span>}
                </span>
              )}
              <span className="truncate px-0.5 text-xs text-foreground">{file.name}</span>
            </button>
          </Tip>
        ))}
      </div>
      {files.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          className={`${TAP} mt-1 inline-flex min-h-6 items-center self-start rounded-sm text-xs font-medium text-muted-foreground underline decoration-border-control underline-offset-2 hover:text-foreground`}
        >
          {all ? "Show fewer" : `Show all ${files.length}`}
        </button>
      )}
    </PanelSection>
  );
}
