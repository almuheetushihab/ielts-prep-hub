// Run: node server.js   (no npm install needed)
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const PORT = process.env.PORT || 3000,
  HOST = process.env.HOST || "127.0.0.1",
  PASS = process.env.ADMIN_PASSWORD || "admin123";
const PUB = path.join(__dirname, "public"),
  UP = path.join(__dirname, "storage", "uploads"),
  DB = path.join(__dirname, "storage", "items.json");
if (HOST !== "127.0.0.1" && PASS === "admin123") {
  console.error("Set ADMIN_PASSWORD before opening to the network.");
  process.exit(1);
}
fs.mkdirSync(UP, { recursive: true });
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css",
  ".pdf": "application/pdf",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".txt": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};
const UPLOADABLE = [
  ".pdf",
  ".mp3",
  ".m4a",
  ".wav",
  ".ogg",
  ".mp4",
  ".webm",
  ".txt",
  ".jpg",
  ".png",
];
const read = () =>
  fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB, "utf8")) : [];
const write = (x) => {
  fs.writeFileSync(DB + ".tmp", JSON.stringify(x, null, 2));
  fs.renameSync(DB + ".tmp", DB);
};
const json = (res, code, x) => {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(x));
};
const add = (item) => {
  const x = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    createdAt: new Date().toISOString(),
    ...item,
  };
  write([x, ...read()]);
  return x;
};
function sendFile(req, res, base, name) {
  const file = path.join(base, name);
  if (!file.startsWith(base + path.sep))
    return json(res, 403, { error: "forbidden" });
  fs.stat(file, (err, s) => {
    if (err || !s.isFile()) return json(res, 404, { error: "not found" });
    const head = {
      "Content-Type":
        TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Accept-Ranges": "bytes",
      "X-Content-Type-Options": "nosniff",
    };
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || "");
    let start = 0,
      end = s.size - 1,
      code = 200;
    if (m) {
      start = +m[1];
      if (m[2]) end = Math.min(+m[2], end);
      if (start > end) {
        res.writeHead(416);
        return res.end();
      }
      code = 206;
      head["Content-Range"] = `bytes ${start}-${end}/${s.size}`;
    }
    head["Content-Length"] = Math.max(0, end - start + 1);
    res.writeHead(code, head);
    if (!s.size) return res.end();
    fs.createReadStream(file, { start, end }).pipe(res);
  });
}
http
  .createServer((req, res) => {
    let url, p;
    try {
      url = new URL(req.url, "http://x");
      p = decodeURIComponent(url.pathname);
    } catch {
      return json(res, 400, { error: "bad url" });
    }
    if (req.method === "GET" && p === "/api/items")
      return json(res, 200, read());
    if (p.startsWith("/api/")) {
      if (req.headers["x-admin-password"] !== PASS)
        return json(res, 401, { error: "wrong password" });
      const q = url.searchParams;
      if (req.method === "POST" && p === "/api/upload") {
        const ext = path.extname(q.get("name") || "").toLowerCase();
        if (!UPLOADABLE.includes(ext))
          return json(res, 400, { error: "file type not allowed" });
        const stored =
            Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ext,
          full = path.join(UP, stored),
          out = fs.createWriteStream(full);
        req.on("aborted", () => {
          out.destroy();
          fs.rmSync(full, { force: true });
        });
        out.on("error", () => json(res, 500, { error: "save failed" }));
        out.on("finish", () =>
          json(
            res,
            200,
            add({
              kind: "file",
              category: q.get("category"),
              title: q.get("title") || q.get("name"),
              url: "/uploads/" + stored,
            }),
          ),
        );
        return req.pipe(out);
      }
      if (req.method === "POST" && p === "/api/items") {
        let body = "";
        req.on("data", (c) => {
          body += c;
          if (body.length > 1e6) req.destroy();
        });
        return req.on("end", () => {
          try {
            const b = JSON.parse(body);
            if (!b.title) throw 0;
            json(
              res,
              200,
              add({
                kind: b.kind,
                category: b.category,
                title: String(b.title),
                text: String(b.text || ""),
                ex: String(b.ex || ""),
                url: /^https:\/\//.test(b.url) ? b.url : "",
              }),
            );
          } catch {
            json(res, 400, { error: "bad data" });
          }
        });
      }
      if (req.method === "GET" && p === "/api/check")
        return json(res, 200, { ok: true });
      if (req.method === "PUT" && p === "/api/items") {
        let body = "";
        req.on("data", (c) => {
          body += c;
          if (body.length > 1e6) req.destroy();
        });
        return req.on("end", () => {
          try {
            const b = JSON.parse(body),
              all = read(),
              x = all.find((i) => i.id === q.get("id"));
            if (!x || !b.title) throw 0;
            x.title = String(b.title);
            x.text = String(b.text || "");
            x.ex = String(b.ex || "");
            write(all);
            json(res, 200, x);
          } catch {
            json(res, 400, { error: "bad data" });
          }
        });
      }
      if (req.method === "DELETE" && p === "/api/items") {
        const all = read(),
          x = all.find((i) => i.id === q.get("id"));
        if (x && x.kind === "file")
          fs.rmSync(path.join(UP, path.basename(x.url)), { force: true });
        write(all.filter((i) => i !== x));
        return json(res, 200, { ok: true });
      }
      return json(res, 404, { error: "not found" });
    }
    if (p.startsWith("/uploads/")) return sendFile(req, res, UP, p.slice(9));
    sendFile(req, res, PUB, p === "/" ? "index.html" : p.slice(1));
  })
  .listen(PORT, HOST, () =>
    console.log(
      `Student: http://localhost:${PORT}\nAdmin:   http://localhost:${PORT}/admin.html`,
    ),
  );
