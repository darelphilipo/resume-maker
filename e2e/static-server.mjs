// Minimal offline static server for the Next.js `output: "export"` build.
// Playwright used to boot `next dev`, whose dev overlay (<nextjs-portal>)
// covered buttons and made pointer clicks flaky. Serving `out/` exercises the
// artifact that actually ships, with no network access or extra dependency.

import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve(process.cwd(), "out");
const BASE_PATH = process.env.PAGES_BASE_PATH ?? "";
const PORT = Number.parseInt(process.env.PORT ?? "3000", 10);

const CONTENT_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/** Strip the deploy base path and resolve a URL to a file inside `out/`. */
function resolveExportPath(pathname) {
  let relative = pathname;

  if (BASE_PATH) {
    if (relative === BASE_PATH) {
      relative = "/";
    } else if (relative.startsWith(`${BASE_PATH}/`)) {
      relative = relative.slice(BASE_PATH.length);
    }
  }

  const decoded = decodeURIComponent(relative);
  const candidate = path.resolve(OUT_DIR, `.${decoded}`);

  if (
    candidate !== OUT_DIR &&
    !candidate.startsWith(`${OUT_DIR}${path.sep}`)
  ) {
    return null;
  }

  if (existsSync(candidate) && statSync(candidate).isDirectory()) {
    return path.join(candidate, "index.html");
  }

  return candidate;
}

const server = createServer((request, response) => {
  const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
  const file = resolveExportPath(pathname);

  if (!file || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Not found");

    return;
  }

  response.writeHead(200, {
    "content-type": CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream",
    "cache-control": "no-store",
  });
  createReadStream(file).pipe(response);
});

server.listen(PORT, () => {
  console.log(`Serving ${OUT_DIR} on http://localhost:${PORT}`);
});
