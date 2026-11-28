import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const globalsCss = readFileSync(
  path.resolve(process.cwd(), "src/app/globals.css"),
  "utf8",
);

/** globals.css is flat, so a selector-to-first-block scan is enough. */
function ruleBody(selector: string): string {
  const start = globalsCss.indexOf(`${selector} {`);

  expect(start, `${selector} rule must exist`).toBeGreaterThanOrEqual(0);

  const open = globalsCss.indexOf("{", start);
  const close = globalsCss.indexOf("}", open);

  return globalsCss.slice(open + 1, close);
}

function channelLuminance(channel: number): number {
  const value = channel / 255;

  return value <= 0.03928
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const channels = hex.slice(1).match(/../g)?.map((part) =>
    channelLuminance(Number.parseInt(part, 16)),
  ) ?? [0, 0, 0];

  return (
    0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  );
}

function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));

  return (lighter + 0.05) / (darker + 0.05);
}

describe("globals.css accessibility defaults", () => {
  it("keeps the muted token at AA contrast on white and tinted chrome", () => {
    const root = ruleBody(":root");
    const muted = /--brand-muted:\s*(#[0-9a-f]{6})/i.exec(root)?.[1];
    const tinted =
      /--brand-surface-muted:\s*(#[0-9a-f]{6})/i.exec(root)?.[1];

    expect(muted).toBeDefined();
    expect(tinted).toBeDefined();

    const mutedHex = muted as string;
    const tintedHex = tinted as string;

    // Hints and summary names use `text-muted` on both surfaces; the old
    // #6a7683 launcher hints and #5b6a7a summary name dipped below 4.5:1.
    expect(contrastRatio(mutedHex, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(mutedHex, tintedHex)).toBeGreaterThanOrEqual(4.5);
  });

  it("declares a light color scheme so native controls match the paper UI", () => {
    expect(ruleBody(":root")).toContain("color-scheme: light;");
  });

  it("disables transitions and animation for reduced-motion users", () => {
    const start = globalsCss.indexOf("@media (prefers-reduced-motion: reduce)");

    expect(start).toBeGreaterThanOrEqual(0);

    const block = globalsCss.slice(start);

    expect(block).toContain("animation-duration: 0.01ms !important;");
    expect(block).toContain("animation-iteration-count: 1 !important;");
    expect(block).toContain("transition-duration: 0.01ms !important;");
    expect(block).toContain("scroll-behavior: auto !important;");
  });
});
