import { decodeInvoice, type InvoiceDraft } from "./draft";
import type { LocalInvoice } from "./pick";

export type ReaderProps = {
  document: LocalInvoice;
  done: (draft: InvoiceDraft) => void;
  fail: (error: string) => void;
};
export type Command =
  | { kind: "begin"; size: number }
  | { kind: "chunk"; offset: number; data: string }
  | { kind: "finish" };
// Each chunk ends on a base64 triplet boundary. Only the local document receives these bytes.
export function readerSession(
  document: LocalInvoice,
  send: (command: Command) => void,
  done: ReaderProps["done"],
  fail: ReaderProps["fail"],
) {
  let offset = 0,
    phase: "ready" | "reading" | "extracting" | "finished" = "ready";
  return (raw: string) => {
    if (phase === "finished") return;
    try {
      const event = JSON.parse(raw);
      if (event.kind === "error") throw Error(String(event.message));
      if (event.kind === "ready" && phase === "ready") {
        phase = "reading";
        send({ kind: "begin", size: document.size });
      } else if (
        event.kind === "next" &&
        phase === "reading" &&
        event.offset === offset
      ) {
        if (offset === document.size) {
          phase = "extracting";
          send({ kind: "finish" });
          return;
        }
        const start = offset,
          end = Math.min(document.size, start + 48 * 1024);
        offset = end;
        send({
          kind: "chunk",
          offset: start,
          data: document.base64.slice((start / 3) * 4, Math.ceil(end / 3) * 4),
        });
      } else if (event.kind === "draft" && phase === "extracting") {
        const draft = decodeInvoice(event.draft);
        phase = "finished";
        done(draft);
      }
    } catch (error) {
      phase = "finished";
      fail((error as Error).message);
    }
  };
}
