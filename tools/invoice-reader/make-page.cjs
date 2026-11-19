const fs = require("node:fs");
const path = require("node:path");
const folder = path.resolve(__dirname, "../../assets/invoice");
const code = ["pdf-worker.js", "pdf-core.js", "reader.js"].map(f => fs.readFileSync(path.join(folder,f),"utf8"));
code.push(fs.readFileSync(path.join(__dirname,"bridge.js"),"utf8"));
const policy = "default-src 'none'; script-src 'nonce-auxoffline'; connect-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'";
const html = '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+ policy +'"></head><body>' +
  code.map(s => '<script nonce="auxoffline">' + s.replace(/<\/script/gi,"<\\/script") + '\n</script>').join("\n") + '</body></html>';
fs.writeFileSync(path.join(folder, "page.json"),JSON.stringify({html})+"\n");
