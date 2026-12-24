import { useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { MarkdownDocument } from "../../../../entities/flowchart";
import { CopyCodeButton } from "../common/copy-code-button";
import { openLink } from "../common/file-link";
import { MarkdownPreview } from "./markdown-preview";
import { NoteTable } from "./note-table";
import { NoteTools } from "./note-tools";
import { useNoteView } from "./use-note-view";
import { useKeyboardRoom } from "./use-keyboard-room";
import "./markdown-editor.css";
import "./note.css";

type MarkdownEditorProps = {
  readonly document: MarkdownDocument;
  readonly onChangeText: (shown: string, next: string) => Promise<void>;
  readonly onOpenFile: (name: string) => boolean;
};

/** Markdown のノートの画面。読む形のまま書ける。 */
export function MarkdownEditor({ document, onChangeText, onOpenFile }: MarkdownEditorProps) {
  const { blocks, hostRef, isWriting, readView } = useNoteView({
    onChangeText,
    onOpenLink: (href) => {
      openLink(href, onOpenFile);
    },
    text: document.text,
  });
  const editorRef = useRef<HTMLElement>(null);
  const rendered = useSyncExternalStore(blocks.subscribe, blocks.read);
  useKeyboardRoom(editorRef, isWriting || rendered.some(({ cell }) => cell !== undefined));

  return (
    <section ref={editorRef} aria-label={document.title} className="app-panel markdown-editor">
      <NoteTools isWriting={isWriting} readView={readView} />
      <div ref={hostRef} className="note" />
      {rendered.map(({ cell, dom, key, kind, text }) =>
        createPortal(
          <>
            {kind === "copy" && <CopyCodeButton code={text} />}
            {kind === "preview" && <MarkdownPreview text={text} onOpenFile={onOpenFile} />}
            {kind === "table" && (
              <NoteTable
                cell={cell}
                dom={dom}
                readView={readView}
                text={text}
                onOpenFile={onOpenFile}
              />
            )}
          </>,
          dom,
          key,
        ),
      )}
    </section>
  );
}
