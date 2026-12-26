import { describe, expect, it } from "vitest";
import {
  ROLLTAPE_VERSION,
  audio,
  discover,
  mcp,
  motion,
  record,
  schema,
  studio,
} from "../src/index.js";
import { runCli } from "../src/cli/index.js";

describe("rolltape U01 scaffold smoke tests", () => {
  it("exports semantic version and all modular domain namespaces", () => {
    expect(ROLLTAPE_VERSION).toMatch(/^\d+\.\d+\.\d+/);
    expect(schema.SCHEMA_MODULE_VERSION).toBe("1.0");
    expect(discover).toBeDefined();
    expect(record).toBeDefined();
    expect(motion).toBeDefined();
    expect(studio).toBeDefined();
    expect(audio).toBeDefined();
    expect(mcp).toBeDefined();
  });

  it("runs CLI --version cleanly and returns exit code 0", async () => {
    let captured = "";
    const originalWrite = process.stdout.write.bind(process.stdout);
    process.stdout.write = ((chunk: string | Uint8Array): boolean => {
      captured += typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
      return true;
    }) as typeof process.stdout.write;

    try {
      const code = await runCli(["--version"]);
      expect(code).toBe(0);
      expect(captured.trim()).toBe(ROLLTAPE_VERSION);
    } finally {
      process.stdout.write = originalWrite;
    }
  });
});
