import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  RenderPresetSchema,
  RenderStyleSchema,
  StudioThemeSchema,
  WindowFrameStyleSchema,
} from "../src/schema/index.js";

describe("U33 Reusable Composite GitHub Action (action.yml)", () => {
  it("defines valid composite action metadata, inputs, and schema-compliant defaults", async () => {
    const raw = await readFile(path.resolve("action.yml"), "utf8");

    expect(raw).toContain('using: "composite"');
    expect(raw).toContain("video-path:");
    expect(raw).toContain("npx --yes rolltape");

    const defaultOf = (key: string): string => {
      const match = new RegExp(`${key}:[\\s\\S]*?default:\\s*"([^"]*)"`).exec(raw);
      return match?.[1] ?? "";
    };

    expect(RenderStyleSchema.safeParse(defaultOf("style")).success).toBe(true);
    expect(RenderPresetSchema.safeParse(defaultOf("preset")).success).toBe(true);
    expect(StudioThemeSchema.safeParse(defaultOf("theme")).success).toBe(true);
    expect(WindowFrameStyleSchema.safeParse(defaultOf("window-frame")).success).toBe(true);
  });

  it("documents action usage in docs/github-action.md", async () => {
    const doc = await readFile(path.resolve("docs/github-action.md"), "utf8");
    expect(doc).toContain("uses: hatimbenayad/rolltape@v0.2.0");
    expect(doc).toContain("upload-artifact");
  });
});
