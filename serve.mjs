// Local preview of docs/ that behaves like GitHub Pages.
//   BASE_PATH  serve from a subfolder, e.g. "/Indulge-Create"
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("./docs", import.meta.url));
const base = (process.env.BASE_PATH || "").replace(/\/+$/, "");
const port = Number(process.env.PORT) || 4173;
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
};
const isFile = (f) => existsSync(f) && statSync(f).isFile();

createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  if (base && path.startsWith(base)) path = path.slice(base.length) || "/";
  const file = join(dist, normalize(path));
  if (!path.endsWith("/") && isFile(join(file, "index.html"))) {
    return res.writeHead(301, { location: `${base}${path}/` }).end();
  }
  const hit = [file, join(file, "index.html")].find(isFile);
  res.writeHead(hit ? 200 : 404, { "content-type": types[extname(hit || "404.html")] || "application/octet-stream" });
  res.end(readFileSync(hit || join(dist, "404.html")));
}).listen(port, () => console.log(`http://localhost:${port}${base}/`));
