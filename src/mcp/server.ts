import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerRollTapeTools } from "./tools.js";

const MCP_SERVER_VERSION = "0.1.0";

export function createRollTapeMcpServer(): McpServer {
  const server = new McpServer({
    name: "rolltape",
    version: MCP_SERVER_VERSION,
  });

  registerRollTapeTools(server);
  return server;
}

export async function startMcpServer(): Promise<void> {
  const server = createRollTapeMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
