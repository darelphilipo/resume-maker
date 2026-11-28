import type { ResumeDocument } from "@/lib/schema/resume.schema";

/**
 * A stable identity for everything in a document **except** the applied
 * Fit-to-1-Page scale.
 *
 * `autoResetFit` must only fire after a content, template, or density edit —
 * never because the fitted page was re-measured. Comparing this key (rather
 * than the document reference) ignores the `fitScale`-only patch that
 * `applyFitScale` commits, so clicking `Fit 1p` cannot immediately undo itself.
 *
 * Keys are sorted so two documents with the same values produce the same key
 * regardless of property insertion order (Zod parsing, immer patches, and
 * test fixtures do not always agree).
 */
export function fitContentKey(doc: ResumeDocument): string {
  const { page, ...metadata } = doc.metadata;
  // `stableStringify` drops undefined entries, so this removes `fitScale`
  // without an unused destructured binding.
  const pageWithoutFit = { ...page, fitScale: undefined };

  return stableStringify({
    ...doc,
    metadata: { ...metadata, page: pageWithoutFit },
  });
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }

  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

    return `{${entries
      .map(([key, entry]) => `${JSON.stringify(key)}:${stableStringify(entry)}`)
      .join(",")}}`;
  }

  return JSON.stringify(value) ?? "null";
}
