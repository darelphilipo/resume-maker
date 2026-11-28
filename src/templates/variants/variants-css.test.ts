import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const variantsCss = readFileSync(
  path.resolve(process.cwd(), "src/templates/variants/variants.css"),
  "utf8",
);

type CssRule = { selector: string; body: string };

/** variants.css is flat (no at-rules), so a simple block scan is enough. */
function cssRules(css: string): CssRule[] {
  const rules: CssRule[] = [];
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");

  for (const match of withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    rules.push({ selector: match[1].trim(), body: match[2] });
  }

  return rules;
}

describe("variants.css skills-first panel", () => {
  it("keeps the boxed Skills panel slim enough for a one-page preset", () => {
    const rule = cssRules(variantsCss).find(
      (candidate) =>
        candidate.selector ===
        '.onyx--skills-first .resume-section[data-section-id="skills"]',
    );

    expect(rule, "the Hybrid Skills-First panel rule must exist").toBeDefined();
    // The box adds its own padding on top of the base section gap, so the
    // vertical inset stays below the original 6pt that pushed presets onto a
    // second page.
    expect(rule?.body).toContain("padding: 4pt 8pt;");
    expect(rule?.body).not.toContain("padding: 6pt 8pt;");
    expect(rule?.body).toContain("border-radius: 4pt;");
  });
});
