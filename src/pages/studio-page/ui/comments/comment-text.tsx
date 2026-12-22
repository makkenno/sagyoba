import { Markdown } from "@tanstack/markdown/react";
import { isValidElement, use, type ComponentPropsWithoutRef } from "react";
import { toImageName } from "#shared/image-paths.ts";
import { SyncedFileNameSchema, type AiName } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { findLinkedFile } from "../../model/comments/linked-files";
import { CopyCodeButton } from "../common/copy-code-button";
import { isExternalLink, toLinkedFileName, toLinkedFilePath } from "../common/file-link";
import { AttachedImage } from "./attached-image";
import { CommentFilesContext } from "./comment-files-context";
import { createMentionExtension } from "./mention-extension";

const components = { a: CommentLink, img: CommentImage, pre: CommentCode };

type CommentTextProps = {
  /** 「@名前」に色を付ける AI の名前。 */
  readonly aiNames: readonly AiName[];
  readonly text: string;
};

/**
 * コメントの本文を Markdown として出す。HTML は文字のまま出す。
 * 1つの改行も、書いたとおりに改行して見せる（CSS の pre-wrap）。
 */
export function CommentText({ aiNames, text }: CommentTextProps) {
  const extensions = [createMentionExtension(aiNames)];
  return (
    <div className="comment-message-text">
      <Markdown components={components} extensions={extensions}>
        {text}
      </Markdown>
    </div>
  );
}

/** 外のリンクは新しいタブで、フォルダの中のファイルは画面の中で開く。 */
function CommentLink({ children, href = "", ...props }: ComponentPropsWithoutRef<"a">) {
  if (!isExternalLink(href)) return <FileLink href={href}>{children}</FileLink>;
  return (
    <a {...props} href={href} rel="noreferrer" target="_blank">
      {children}
    </a>
  );
}

/** フォルダの中のファイルへのリンク。ファイルがなければ、そう分かる文字にする。 */
function FileLink({ children, href = "" }: ComponentPropsWithoutRef<"a">) {
  const { files, openFile } = use(CommentFilesContext);
  const name = toLinkedFileName(href);
  const file = findLinkedFile(files, name);
  if (file !== undefined) {
    return (
      <a
        href={href}
        title={file.name}
        onClick={(event) => {
          // フォルダの中のファイルは、このサーバーからは直接開けない。
          event.preventDefault();
          openFile(file.name);
        }}
      >
        {children}
      </a>
    );
  }
  // ソースコードなど、この画面で開かないものへのリンクは、文字のまま見せる。
  if (!SyncedFileNameSchema.safeParse(toLinkedFilePath(href)).success)
    return <span>{children}</span>;
  return (
    <span className="comment-missing-file" title={name}>
      {children}
      {t("（ファイルが見つかりません）")}
    </span>
  );
}

/** 添えた画像は、その場に出す。外の画像は読み込まない。コメントを開いただけで、外へ通信しないようにする。 */
function CommentImage({ alt = "", src = "" }: ComponentPropsWithoutRef<"img">) {
  const name = toImageName(src);
  if (name !== undefined) return <AttachedImage label={alt} name={name} />;
  return <CommentLink href={typeof src === "string" ? src : ""}>{alt || src}</CommentLink>;
}

/** コードには、コピーのボタンを添える。長い行に重ならないよう、横に並べる。 */
function CommentCode({ children, ...props }: ComponentPropsWithoutRef<"pre">) {
  const code = isValidElement<{ readonly children?: unknown }>(children)
    ? children.props.children
    : undefined;
  return (
    <div className="comment-code">
      <pre {...props}>{children}</pre>
      {typeof code === "string" && code.trim() !== "" && (
        <CopyCodeButton code={code.replace(/\n$/u, "")} />
      )}
    </div>
  );
}
