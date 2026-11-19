import React, { useLayoutEffect, useRef } from "react";
import { readerSession, type ReaderProps } from "./reader-session";
const page = require("../../assets/invoice/page.json") as { html: string };

export default function Reader({ document, done, fail }: ReaderProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const callbacks = useRef({ done, fail });
  useLayoutEffect(() => {
    callbacks.current = { done, fail };
  }, [done, fail]);
  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return;
    const handle = readerSession(
      document,
      (cmd) => node.contentWindow?.postMessage(cmd, "*"),
      (draft) => callbacks.current.done(draft),
      (error) => callbacks.current.fail(error),
    );
    const listener = (event: MessageEvent) => {
      if (event.source === node.contentWindow && typeof event.data === "string")
        handle(event.data);
    };
    window.addEventListener("message", listener);
    node.srcdoc = page.html;
    return () => window.removeEventListener("message", listener);
  }, [document]);
  return (
    <iframe
      ref={frame}
      title="On-device invoice reader"
      sandbox="allow-scripts"
      style={{ width: 1, height: 1, position: "absolute", border: 0 }}
    />
  );
}
