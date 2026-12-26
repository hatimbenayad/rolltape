import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MCP_TOOL_NAMES, createRollTapeMcpServer } from "../src/mcp/index.js";

const execFileAsync = promisify(execFile);

describe("U09 MCP server integration (in-memory transport)", () => {
  let client: Client;
  let httpServer: http.Server;
  let baseUrl: string;
  let tmpDir: string;
  let syntheticMp4: string;

  beforeAll(async () => {
    const mcpServer = createRollTapeMcpServer();
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await mcpServer.connect(serverTransport);

    client = new Client({ name: "rolltape-test-client", version: "1.0.0" });
    await client.connect(clientTransport);

    httpServer = http.createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<!doctype html><html><head><title>MCP Fixture App</title></head><body>
        <h1>MCP Workspace</h1>
        <button data-testid="create-btn">Create Project</button>
      </body></html>`);
    });
    await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", () => resolve()));
    baseUrl = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;

    tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u09-"));
    syntheticMp4 = path.join(tmpDir, "rendered.mp4");
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "testsrc2=size=640x360:rate=30:duration=1",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-pix_fmt",
        "yuv420p",
        syntheticMp4,
      ],
      { timeout: 20_000 },
    );
  });

  afterAll(async () => {
    await client.close();
    await rm(tmpDir, { recursive: true, force: true });
    await new Promise<void>((resolve, reject) =>
      httpServer.close((err) => (err ? reject(err) : resolve())),
    );
  });

  it("registers all 5 expected rolltape MCP tools", async () => {
    const listed = await client.listTools();
    const names = listed.tools.map((t) => t.name).sort();
    expect(names).toEqual([...MCP_TOOL_NAMES].sort());
  });

  it("executes discover_app and plan_demo against a live localhost server", async () => {
    const discovered = await client.callTool({
      name: "discover_app",
      arguments: { url: baseUrl },
    });
    expect(discovered.isError).toBeFalsy();
    const textBlock = (discovered.content as Array<{ type: string; text?: string }>)[0];
    const discJson = JSON.parse(textBlock?.text ?? "{}") as {
      ok: boolean;
      title: string;
      elements: Array<{ selector: string }>;
    };
    expect(discJson.ok).toBe(true);
    expect(discJson.title).toBe("MCP Fixture App");
    expect(discJson.elements.some((e) => e.selector === '[data-testid="create-btn"]')).toBe(true);

    const outPlan = path.join(tmpDir, "mcp.plan.json");
    const planned = await client.callTool({
      name: "plan_demo",
      arguments: { url: baseUrl, outPath: outPlan },
    });
    expect(planned.isError).toBeFalsy();
    const planText = (planned.content as Array<{ type: string; text?: string }>)[0];
    const planJson = JSON.parse(planText?.text ?? "{}") as { ok: boolean; planPath: string };
    expect(planJson.ok).toBe(true);
    expect(planJson.planPath).toBe(outPlan);
  }, 30_000);

  it("returns native PNG image + metadata from inspect_frame", async () => {
    const inspected = await client.callTool({
      name: "inspect_frame",
      arguments: { videoPath: syntheticMp4, timestampMs: 300 },
    });
    expect(inspected.isError).toBeFalsy();

    const blocks = inspected.content as Array<{
      type: string;
      data?: string;
      mimeType?: string;
      text?: string;
    }>;
    const imageBlock = blocks.find((b) => b.type === "image");
    const textBlock = blocks.find((b) => b.type === "text");

    expect(imageBlock?.mimeType).toBe("image/png");
    const pngBytes = Buffer.from(imageBlock?.data ?? "", "base64");
    // Verify PNG magic signature 89 50 4E 47
    expect(pngBytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(true);

    const meta = JSON.parse(textBlock?.text ?? "{}") as { ok: boolean; width: number; height: number };
    expect(meta.ok).toBe(true);
    expect(meta.width).toBe(640);
    expect(meta.height).toBe(360);
  });

  it("returns structured isError responses when required inputs are omitted", async () => {
    const badRecord = await client.callTool({
      name: "record_flow",
      arguments: {},
    });
    expect(badRecord.isError).toBe(true);

    const badInspect = await client.callTool({
      name: "inspect_frame",
      arguments: {},
    });
    expect(badInspect.isError).toBe(true);
  });
});
