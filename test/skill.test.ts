import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MCP_TOOL_NAMES } from "../src/mcp/index.js";
import { WindowFrameStyleSchema } from "../src/schema/index.js";
import { RENDER_PRESETS, STUDIO_THEMES } from "../src/studio/index.js";

describe("U10/U31 Portable Agent Skill (SKILL.md) & docs contract parity", () => {
  it("keeps skills/rolltape/SKILL.md and root SKILL.md byte-for-byte identical with valid frontmatter", async () => {
    const skillCanonical = await readFile(path.resolve("skills/rolltape/SKILL.md"), "utf8");
    const skillRoot = await readFile(path.resolve("SKILL.md"), "utf8");

    expect(skillCanonical).toBe(skillRoot);
    expect(skillCanonical.startsWith("---\n")).toBe(true);
    expect(skillCanonical).toContain("name: rolltape");
    expect(skillCanonical).toMatch(/description:\s+.{40,}/);
  });

  it("documents every live MCP tool, preset, studio theme, window frame, launch flag, and exit code", async () => {
    const skill = await readFile(path.resolve("skills/rolltape/SKILL.md"), "utf8");

    for (const toolName of MCP_TOOL_NAMES) {
      expect(skill).toContain(toolName);
    }
    for (const preset of Object.keys(RENDER_PRESETS)) {
      expect(skill).toContain(`\`${preset}\``);
    }
    for (const theme of Object.keys(STUDIO_THEMES)) {
      expect(skill).toContain(`\`${theme}\``);
    }
    for (const frame of WindowFrameStyleSchema.options) {
      expect(skill).toContain(`\`${frame}\``);
    }
    for (const flag of [
      "--style launch",
      "--pacing launch",
      "--bgm auto",
      "--brand",
      "--camera-3d",
      "--spotlight",
      "--viewport",
    ]) {
      expect(skill).toContain(flag);
    }
    for (const code of ["`0`", "`1`", "`2`", "`3`"]) {
      expect(skill).toContain(code);
    }
  });

  it("ships skills and SKILL.md in package.json files and covers major agent hosts in docs", async () => {
    const pkg = JSON.parse(await readFile(path.resolve("package.json"), "utf8")) as {
      files?: string[];
    };
    expect(pkg.files).toContain("skills");
    expect(pkg.files).toContain("SKILL.md");

    const guide = await readFile(path.resolve("docs/agent-integrations.md"), "utf8");
    expect(guide).toContain("Claude Code");
    expect(guide).toContain("Cursor");
    expect(guide).toContain("Codex");
    expect(guide).toContain("Antigravity");
    expect(guide).toContain("Launch Video Recipe");
  });
});
