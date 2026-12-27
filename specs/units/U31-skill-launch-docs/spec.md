# Unit Spec: U31 — Portable `SKILL.md` v0.2 Launch Recipes, Docs & Contract Parity Tests

- **Issue:** #51
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** U29 (`#49`), U30 (`#50`)

## 1. Purpose
Upgrade `skills/rolltape/SKILL.md`, root `SKILL.md`, `docs/agent-integrations.md`, and `test/skill.test.ts` so every coding agent (Claude Code, Cursor, Codex, Antigravity) has up-to-date v0.2.0 Launch Video Engine recipes and automated parity verification against live schemas.

## 2. Acceptance Criteria
1. `skills/rolltape/SKILL.md` and root `SKILL.md` remain byte-for-byte identical with valid YAML frontmatter.
2. Both document `--style launch`, `--pacing launch`, `--bgm auto|<file>`, `--brand`, `--camera-3d`, `--spotlight`, `--viewport`, all 8 themes, and all 6 window/device frames (`macos-dark`, `macos-light`, `minimal`, `none`, `iphone-dark`, `iphone-light`).
3. `docs/agent-integrations.md` includes a dedicated Launch Video Recipe prompt & workflow for Claude Code, Cursor, Codex, and Antigravity.
4. `test/skill.test.ts` asserts 100% parity with `MCP_TOOL_NAMES`, `RENDER_PRESETS`, `STUDIO_THEMES`, `WindowFrameStyleSchema.options`, and core v0.2.0 Launch Mode flags.
