import { Fragment } from "react";

/**
 * Agent-written text (autopilot summaries, activity) as plain text with its light markdown honored:
 * **bold** becomes bold, stray markdown markers are dropped, and line breaks are kept (via CSS).
 * Never HTML: the text comes from a model.
 */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return (
    <span className="rich">
      {parts.map((part, i) => (i % 2 === 1 ? <b key={i}>{part}</b> : <Fragment key={i}>{part.replace(/(^|\s)[*_#]+(?=\S)|(?<=\S)[*_]+(?=\s|$)/g, "$1")}</Fragment>))}
    </span>
  );
}
