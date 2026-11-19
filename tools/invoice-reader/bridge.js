/* Runs only in the local isolated invoice document. */
(() => {
  function reply(message) {
    const data = JSON.stringify(message);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(data);
    else window.parent.postMessage(data, "*");
  }
  let buffer, offset = 0;
  function receive(message) {
    try {
      if (message.kind === "begin") {
        if (buffer || !Number.isInteger(message.size) || message.size < 1 || message.size > AuxInvoiceReader.maxBytes) throw Error("Choose a PDF up to 12 MB.");
        buffer = new Uint8Array(message.size); offset = 0;
      } else if (message.kind === "chunk") {
        const bytes = atob(message.data);
        if (!buffer || offset !== message.offset || offset + bytes.length > buffer.length) throw Error("The invoice could not be read completely.");
        for (let i=0; i<bytes.length; i++) buffer[offset++] = bytes.charCodeAt(i);
      } else if (message.kind === "finish") {
        if (!buffer || offset !== buffer.length) throw Error("Incomplete invoice.");
        const bytes = buffer; buffer = null;
        AuxInvoiceReader.read(bytes).then(draft=>reply({kind:"draft",draft})).catch(e=>reply({kind:"error",message:e.message}));
        return;
      } else return;
      reply({kind:"next", offset});
    } catch (e) { buffer = null; reply({kind:"error",message:e.message}); }
  }
  window.acceptInvoiceChunk = receive;
  window.addEventListener("message",event=>{if(event.source===window.parent) receive(event.data);});
  reply({kind:"ready"});
})();
