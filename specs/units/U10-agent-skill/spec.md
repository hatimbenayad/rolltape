# Unit Spec: U10 — Portable Agent Skill (`SKILL.md`) & Agent Integration Guides

- **Issue:** `#11`
- **Milestone:** `v0.3.0 - MCP, Skill & Launch`
- **Dependencies:** `#9` (`U08`), `#10` (`U09`)

## 1. Objective
Ship a portable, copy-paste Agent Skill (`skills/rolltape/SKILL.md` mirrored at root `SKILL.md`) and integration guide (`docs/agent-integrations.md`) so Claude Code, Cursor, Codex, and Antigravity agents can autonomously discover, record, render, and visually self-verify Screen Studio–grade product demos right after finishing a UI feature.

## 2. Behavioral Requirements
1. **Portable Skill (`skills/rolltape/SKILL.md` & `SKILL.md`):**
   - Valid YAML frontmatter with `name: rolltape` and concise trigger `description`.
   - Documents 1-command CLI usage, subcommands (`plan`, `record`, `render`, `mcp`, `doctor`), all presets (`16:9`, `1:1`, `9:16`, `gif`), all themes (`studio-dark`, `aurora`, `sunset`, `slate`, `minimal-light`), `--json`, and strict exit codes (`0/1/2/3`).
   - Documents all 5 MCP tools (`discover_app`, `plan_demo`, `record_flow`, `render_video`, `inspect_frame`) and the autonomous `render_video -> inspect_frame` visual self-QA loop.
   - Includes copy-paste MCP config snippets for Claude Code, Cursor, Codex, and Antigravity.
2. **Integration Guide (`docs/agent-integrations.md`):**
   - Step-by-step setup for Claude Code (`claude mcp add`), Cursor (`.cursor/mcp.json`), Codex (`~/.codex/config.toml`), and Antigravity (`mcp_config.json` + skill installation).
3. **Contract Parity Test (`test/skill.test.ts`):**
   - Automated Vitest check guarantees `skills/rolltape/SKILL.md` and root `SKILL.md` remain synchronized and reference every real `MCP_TOOL_NAMES`, `RENDER_PRESETS`, `STUDIO_THEMES`, and `package.json` `files` entry.

## 3. Acceptance Criteria
- [ ] `skills/rolltape/SKILL.md` and `SKILL.md` exist and match identically.
- [ ] `docs/agent-integrations.md` covers Claude Code, Cursor, Codex, and Antigravity.
- [ ] `test/skill.test.ts` passes locally and in CI.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
