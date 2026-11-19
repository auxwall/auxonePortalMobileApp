#!/usr/bin/env node
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(process.argv[2] || "dist");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".css": "text/css",
  ".svg": "image/svg+xml",
};
const server = http.createServer((req, res) => {
  let relative;
  try {
    relative = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    ).replace(/^\/+/, "");
  } catch {
    res.writeHead(400).end();
    return;
  }
  let file = path.resolve(root, relative);
  if (file !== root && !file.startsWith(root + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile())
    file = path.join(root, "index.html");
  if (!fs.existsSync(file)) {
    res.writeHead(404).end("Export the demo web preview first.");
    return;
  }
  res.writeHead(200, {
    "Content-Type": types[path.extname(file)] || "application/octet-stream",
    "Cache-Control": "no-store",
  });
  fs.createReadStream(file).pipe(res);
});
server.listen(Number(process.env.PORT || 8793), "127.0.0.1", () =>
  console.log(
    "Synthetic preview on http://127.0.0.1:" + (process.env.PORT || 8793),
  ),
);
