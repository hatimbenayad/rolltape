# Implementation Plan: U09 — MCP Server

## File Map
- `src/mcp/tools.ts` — `MCP_TOOL_NAMES`, `extractVideoFramePng`, and `registerRollTapeTools(server)` registering all 5 validated MCP tools.
- `src/mcp/server.ts` — `createRollTapeMcpServer()` and `startMcpServer()` over `StdioServerTransport`.
- `src/mcp/index.ts` — Barrel exports.
- `src/cli/index.ts` — Wire `rolltape mcp` command directly to `startMcpServer()`.
- `test/mcp.test.ts` — In-memory MCP `Client` <-> `McpServer` integration tests covering tool listing, `discover_app`, `plan_demo`, `inspect_frame` (PNG image block validation), and structured error responses.
