import { describe, expect, it } from "vitest";

import { createEmptyResume } from "@/lib/schema/defaults";
import type { ResumeDocument } from "@/lib/schema/resume.schema";

import { fitContentKey } from "./fitContentKey";

describe("fitContentKey", () => {
  it("ignores the applied fit scale", () => {
    const doc = createEmptyResume();
    const fitted: ResumeDocument = {
      ...doc,
      metadata: {
        ...doc.metadata,
        page: { ...doc.metadata.page, fitScale: 0.85 },
      },
    };

    expect(fitContentKey(fitted)).toBe(fitContentKey(doc));
  });

  it("changes after a content, template, or density edit", () => {
    const doc = createEmptyResume();
    const base = fitContentKey(doc);

    expect(
      fitContentKey({ ...doc, basics: { ...doc.basics, name: "Ada Lovelace" } }),
    ).not.toBe(base);
    expect(
      fitContentKey({
        ...doc,
        metadata: { ...doc.metadata, template: "gengar" },
      }),
    ).not.toBe(base);
    expect(
      fitContentKey({
        ...doc,
        metadata: {
          ...doc.metadata,
          design: { ...doc.metadata.design, density: "compact" },
        },
      }),
    ).not.toBe(base);
  });

  it("does not depend on property insertion order", () => {
    const first = {
      name: "Ada",
      metadata: { page: { fitScale: 1 }, template: "onyx" },
      skills: [],
    } as unknown as ResumeDocument;
    const second = {
      skills: [],
      metadata: { template: "onyx", page: { fitScale: 0.8 } },
      name: "Ada",
    } as unknown as ResumeDocument;

    expect(fitContentKey(first)).toBe(fitContentKey(second));
  });
});
