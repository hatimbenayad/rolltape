# Coding Agent Integration Guide

`rolltape` ships with both a **stdio MCP Server** (`rolltape mcp`) and a **portable Agent Skill** (`skills/rolltape/SKILL.md`), so any coding agent can automatically shoot and visually verify a 60fps product demo or SaaS launch trailer right after finishing a UI feature.

---

## 1. Install the Portable Agent Skill

```bash
npx skills add hatimbenayad/rolltape
```

Or copy [`skills/rolltape/SKILL.md`](../skills/rolltape/SKILL.md) directly into your agent's skills directory (e.g., `.claude/skills/rolltape/SKILL.md` or `.agents/skills/rolltape/SKILL.md`).

---

## 2. Connect the MCP Server

### Claude Code
```bash
claude mcp add rolltape -- npx -y rolltape mcp
```

### Cursor
Add to `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "rolltape": {
      "command": "npx",
      "args": ["-y", "rolltape", "mcp"]
    }
  }
}
```

### OpenAI Codex
Add to `~/.codex/config.toml`:

```toml
[mcp_servers.rolltape]
command = "npx"
args = ["-y", "rolltape", "mcp"]
```

### Google Antigravity
Add `rolltape` to your MCP server configuration (`mcp_config.json`):

```json
{
  "mcpServers": {
    "rolltape": {
      "command": "npx",
      "args": ["-y", "rolltape", "mcp"]
    }
  }
}
```

---

## 3. Launch Video Recipe (v0.2.0)

Ask Claude Code, Cursor, Codex, or Antigravity:

> *"Start the local dev server, use `rolltape` in Launch Mode (`style: "launch"`, `pacing: "launch"`, `theme: "apple-clean"`, `bgm: { mode: "auto" }`, `brand: { name: "PulseBoard", badge: "v2.0" }`) to shoot both a `16:9` launch trailer MP4 and a `9:16` iPhone reel (`iphone-dark`, `violet-glow`), then call `inspect_frame` on the hook title and zoomed spotlight click to confirm 3D framing and cursor alignment before attaching the outputs."*

### Classic Studio Demo Prompt

> *"Start the local dev server, use `rolltape` to record a 60fps demo showcasing the new command palette and task creation flow (`studio-dark` theme, `16:9` MP4 + README `gif`), and inspect a zoomed click frame with `inspect_frame` to confirm framing before attaching the output."*
