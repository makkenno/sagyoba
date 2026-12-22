import { EditableTitle } from "../common/editable-title";
import { FileReferencesButton } from "../comments/file-references-button";

type ChatHeaderProps = {
  readonly onRename: (title: string) => void;
  readonly title: string;
};

/** 会話の名前と、このファイルを参照している所。 */
export function ChatHeader({ onRename, title }: ChatHeaderProps) {
  return (
    <header className="chat-note-header">
      <h2 className="chat-note-title">
        <EditableTitle title={title} onRename={onRename} />
      </h2>
      <FileReferencesButton />
    </header>
  );
}
