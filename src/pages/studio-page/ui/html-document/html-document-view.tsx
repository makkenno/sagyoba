import { t } from "../../../../shared/lib/i18n";
import { use, useRef, useState } from "react";
import { Button, useComputedColorScheme } from "@mantine/core";
import type { HtmlDocument } from "../../../../entities/flowchart";
import { SendCommentContext } from "../comments/start-comment-context";
import { AnswerDraft } from "./answer-draft";
import { hasControls, toAnswerText } from "./html-answers";
import { listenToPage } from "./listen-to-page";
import { toSafeHtml } from "./safe-html";
import { useHtmlAnswers, type HtmlAnswers } from "./use-html-answers";
import { useRequestedHtmlLine } from "./use-requested-html-line";
import "../comments/comments.css";
import "./html-document.css";

type HtmlDocumentViewProps = {
  readonly answers: HtmlAnswers;
  readonly document: HtmlDocument;
  readonly onOpenFile: (name: string) => boolean;
};

/** AI が作った HTML を出す。JavaScript は動かさず、この画面のほかの所にも触らせない。 */
export function HtmlDocumentView({ answers, document, onOpenFile }: HtmlDocumentViewProps) {
  const colorScheme = useComputedColorScheme("light", { getInitialValueInEffect: false });
  const sendComment = use(SendCommentContext);
  /** 今の枠の中身。AI が直すと、新しいものに替わる。 */
  const [shownPage, setShownPage] = useState<Document>();
  useHtmlAnswers(shownPage, answers);
  useRequestedHtmlLine(shownPage, document.text);
  /** 送る前に見せている回答。 */
  const [draft, setDraft] = useState<string>();
  const scrollRef = useRef({ left: 0, top: 0 });
  const { hasBlockedParts, html } = toSafeHtml(document.text);

  const follow = (frame: HTMLIFrameElement) => {
    const page = frame.contentDocument;
    if (page === null) return;
    setShownPage(page);
    // AI が直すと読み直すので、読んでいた所に戻す。
    frame.contentWindow?.scrollTo({ ...scrollRef.current, behavior: "instant" });
    listenToPage(frame, page, {
      onOpenFile,
      onScroll: (position) => {
        scrollRef.current = position;
      },
    });
  };

  return (
    <section aria-label={document.title} className="app-panel html-document">
      <div className="html-document-bar">
        {hasBlockedParts && (
          <p>
            {t(
              "JavaScript と、外から読み込む部品は動きません。CSS で書き直すよう AI に伝えてください。",
            )}
          </p>
        )}
        {shownPage !== undefined && hasControls(shownPage) && (
          <Button
            disabled={sendComment === undefined}
            size="compact-sm"
            onClick={() => {
              setDraft(toAnswerText(shownPage));
            }}
          >
            {t("回答を AI に送る")}
          </Button>
        )}
      </div>
      {draft !== undefined && (
        <AnswerDraft
          text={draft}
          onClose={() => {
            setDraft(undefined);
          }}
          onSend={sendComment}
        />
      )}
      <iframe
        sandbox="allow-same-origin"
        srcDoc={html}
        style={{ colorScheme }}
        title={document.title}
        onLoad={(event) => {
          follow(event.currentTarget);
        }}
      />
    </section>
  );
}
