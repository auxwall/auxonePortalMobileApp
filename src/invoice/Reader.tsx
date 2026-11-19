import React, { useRef } from "react";
import WebView from "react-native-webview";
import { readerSession, type ReaderProps } from "./reader-session";

export default function Reader({ document, done, fail }: ReaderProps) {
  const view = useRef<WebView<object>>(null);
  const handler = useRef<ReturnType<typeof readerSession> | null>(null);
  function onReply(data: string) {
    handler.current ??= readerSession(
      document,
      (command) => {
        view.current?.injectJavaScript(
          "window.acceptInvoiceChunk(" + JSON.stringify(command) + ");true;",
        );
      },
      done,
      fail,
    );
    handler.current(data);
  }
  const { html } = require("../../assets/invoice/page.json") as {
    html: string;
  };
  return (
    <WebView<object>
      ref={view}
      source={{ html, baseUrl: "about:blank" }}
      style={{ height: 1, width: 1, opacity: 0, flex: 0 }}
      originWhitelist={["*"]}
      incognito
      javaScriptEnabled
      domStorageEnabled={false}
      allowFileAccess={false}
      allowFileAccessFromFileURLs={false}
      allowUniversalAccessFromFileURLs={false}
      mixedContentMode="never"
      javaScriptCanOpenWindowsAutomatically={false}
      sharedCookiesEnabled={false}
      thirdPartyCookiesEnabled={false}
      onShouldStartLoadWithRequest={(r) => r.url === "about:blank"}
      onMessage={(event) => onReply(event.nativeEvent.data)}
      onError={() => fail("The on-device invoice reader could not open.")}
      onRenderProcessGone={() =>
        fail("The invoice reader closed. Try a smaller PDF.")
      }
      onContentProcessDidTerminate={() =>
        fail("The invoice reader closed. Try a smaller PDF.")
      }
    />
  );
}
