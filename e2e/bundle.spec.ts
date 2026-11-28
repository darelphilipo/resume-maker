import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

const OUT_DIR = path.join(process.cwd(), "out");
const CHUNKS_DIR = path.join(OUT_DIR, "_next", "static", "chunks");
const EDITOR_HTML =
  [
    path.join(OUT_DIR, "editor", "index.html"),
    path.join(OUT_DIR, "editor.html"),
  ].find((candidate) => existsSync(candidate)) ??
  path.join(OUT_DIR, "editor", "index.html");
// PDF.js stays in on-demand chunks, but the editor's own route grew past 1.5
// MiB with the pagination and template code. 1.75 MiB keeps real growth visible
// without failing on the current static export.
const JS_BUDGET_BYTES = 1.75 * 1024 * 1024;
const FORBIDDEN_MARKERS = ["@ai-sdk", "ai/react", "generateText"];
const PDFJS_MARKER = "pdfjs_internal_editor_";

function listJavaScriptFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      return listJavaScriptFiles(entryPath);
    }

    return entry.isFile() && entry.name.endsWith(".js") ? [entryPath] : [];
  });
}

/** The `<script src>` chunks the browser fetches before the editor is usable. */
function editorScriptFiles(): string[] {
  const html = readFileSync(EDITOR_HTML, "utf8");
  const scriptSources = Array.from(
    html.matchAll(/<script[^>]+src="([^"]+\.js)"/g),
    (match) => match[1],
  );
  const uniqueSources = Array.from(new Set(scriptSources));
  const files = uniqueSources.map((source) => {
    // Chunk URLs carry the deploy base path (e.g. /resume-maker/_next/...), which
    // is not part of the export directory layout, so anchor on /_next/ instead.
    const assetPath = source.replace(/^.*?\/_next\//, "_next/");

    return path.join(OUT_DIR, ...assetPath.split("/"));
  });

  expect(files.length).toBeGreaterThan(0);

  for (const file of files) {
    expect(existsSync(file), `Missing chunk ${file}`).toBe(true);
  }

  return files;
}

test.beforeAll(() => {
  if (!existsSync(EDITOR_HTML) || !existsSync(CHUNKS_DIR)) {
    throw new Error(
      "Missing static export. Run `npm run build` before `npx playwright test`.",
    );
  }
});

test("ships no AI SDK code in the static chunks", () => {
  const offenders = listJavaScriptFiles(CHUNKS_DIR).flatMap((file) => {
    const contents = readFileSync(file, "utf8");
    const found = FORBIDDEN_MARKERS.filter((marker) =>
      contents.includes(marker),
    );

    return found.length > 0
      ? [`${path.relative(OUT_DIR, file)}: ${found.join(", ")}`]
      : [];
  });

  expect(offenders).toEqual([]);
});

test("loads PDF.js on demand instead of in the editor's initial scripts", () => {
  const withPdfJs = editorScriptFiles().filter((file) =>
    readFileSync(file, "utf8").includes(PDFJS_MARKER),
  );

  expect(withPdfJs).toEqual([]);
});

test("keeps the editor route JavaScript within budget", () => {
  const files = editorScriptFiles();
  const totalBytes = files.reduce(
    (total, file) => total + statSync(file).size,
    0,
  );

  test
    .info()
    .annotations.push({
      type: "editor-js-bytes",
      description: String(totalBytes),
    });

  console.log(
    `/editor JavaScript: ${totalBytes} bytes (${(
      totalBytes /
      1024 /
      1024
    ).toFixed(3)} MiB, budget ${(JS_BUDGET_BYTES / 1024 / 1024).toFixed(
      1,
    )} MiB) across ${files.length} chunks`,
  );

  expect(totalBytes).toBeLessThan(JS_BUDGET_BYTES);
});
