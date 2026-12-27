import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  EXIT_CODES,
  buildRenderConfigFromFlags,
  parseBgmFlag,
  parseViewportFlag,
  runCli,
} from "../src/cli/index.js";
import { parsePlan } from "../src/schema/index.js";

describe("U29 CLI Launch Mode Flags & Smart Defaults", () => {
  it("applies smart zero-config launch defaults when --style launch is set and honors overrides", () => {
    const launchCfg = buildRenderConfigFromFlags({ style: "launch" });
    expect(launchCfg.style).toBe("launch");
    expect(launchCfg.pacing).toBe("launch");
    expect(launchCfg.theme).toBe("apple-clean");
    expect(launchCfg.windowFrame).toBe("macos-light");
    expect(launchCfg.camera3d.enabled).toBe(true);
    expect(launchCfg.spotlight.enabled).toBe(true);

    const mobileLaunch = buildRenderConfigFromFlags({ style: "launch", preset: "9:16" });
    expect(mobileLaunch.windowFrame).toBe("iphone-dark");

    const overridden = buildRenderConfigFromFlags({
      style: "launch",
      theme: "violet-glow",
      camera3d: false,
      spotlight: false,
      brand: "PulseBoard",
      brandBadge: "v2.0",
      brandPosition: "bottom-right",
      bgm: "auto",
      bgmVolume: "0.35",
    });
    expect(overridden.theme).toBe("violet-glow");
    expect(overridden.camera3d.enabled).toBe(false);
    expect(overridden.spotlight.enabled).toBe(false);
    expect(overridden.brand).toEqual({
      name: "PulseBoard",
      badge: "v2.0",
      position: "bottom-right",
    });
    expect(overridden.bgm.mode).toBe("auto");
    expect(overridden.bgm.volume).toBe(0.35);

    // Default studio mode preserves v0.1.0 defaults
    const studioCfg = buildRenderConfigFromFlags({});
    expect(studioCfg.style).toBe("studio");
    expect(studioCfg.theme).toBe("studio-dark");
    expect(studioCfg.windowFrame).toBe("macos-dark");
    expect(studioCfg.camera3d.enabled).toBe(false);
    expect(studioCfg.spotlight.enabled).toBe(false);
  });

  it("parses --viewport and --bgm flags strictly and rejects invalid inputs", () => {
    expect(parseViewportFlag("1440x900")).toEqual({ width: 1440, height: 900 });
    expect(parseViewportFlag("390X844")).toEqual({ width: 390, height: 844 });
    expect(() => parseViewportFlag("invalid")).toThrow();
    expect(() => parseViewportFlag("100x100")).toThrow();

    expect(parseBgmFlag("off")).toEqual({ mode: "off" });
    expect(parseBgmFlag("AUTO")).toEqual({ mode: "auto" });
    expect(parseBgmFlag("./music/track.mp3")).toEqual({
      mode: "file",
      path: "./music/track.mp3",
    });
    expect(() => parseBgmFlag("   ")).toThrow();
  });

  describe("Live CLI --style launch planning & fail-fast exit code 2", () => {
    let server: http.Server;
    let baseUrl: string;
    let tmpDir: string;

    beforeAll(async () => {
      server = http.createServer((_req, res) => {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(`<!doctype html><html><head><title>PulseBoard</title></head><body>
          <h1>Ship faster</h1>
          <button data-testid="new-task">New Task</button>
          <input type="text" placeholder="Task title" />
        </body></html>`);
      });
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
      baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u29-"));
    });

    afterAll(async () => {
      await rm(tmpDir, { recursive: true, force: true });
      await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
    });

    it("plans a launch storyboard via `rolltape plan --style launch --viewport 1280x720 --json` and rejects bad flags with exit code 2", async () => {
      const captureStdout = async (args: string[]) => {
        let buf = "";
        const orig = process.stdout.write.bind(process.stdout);
        process.stdout.write = ((chunk: string | Uint8Array): boolean => {
          buf += typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
          return true;
        }) as typeof process.stdout.write;
        try {
          const code = await runCli(args);
          return { code, stdout: buf };
        } finally {
          process.stdout.write = orig;
        }
      };

      const badStyle = await captureStdout([baseUrl, "--style", "cinematic", "--json"]);
      expect(badStyle.code).toBe(EXIT_CODES.INVALID_ARGS);
      expect((JSON.parse(badStyle.stdout) as { ok: boolean }).ok).toBe(false);

      const badViewport = await captureStdout([baseUrl, "--viewport", "bad", "--json"]);
      expect(badViewport.code).toBe(EXIT_CODES.INVALID_ARGS);
      expect((JSON.parse(badViewport.stdout) as { ok: boolean }).ok).toBe(false);

      const outPlanPath = path.join(tmpDir, "launch.plan.json");
      const planned = await captureStdout([
        "plan",
        baseUrl,
        "--style",
        "launch",
        "--pacing",
        "launch",
        "--viewport",
        "1280x720",
        "--out",
        outPlanPath,
        "--json",
      ]);
      expect(planned.code).toBe(EXIT_CODES.OK);
      const parsedOut = JSON.parse(planned.stdout) as { ok: boolean; planPath: string };
      expect(parsedOut.ok).toBe(true);

      const diskPlan = parsePlan(JSON.parse(await readFile(outPlanPath, "utf8")));
      expect(diskPlan.viewport).toMatchObject({ width: 1280, height: 720 });
      expect(diskPlan.scenes[0]?.kind).toBe("title");
      expect(diskPlan.scenes[diskPlan.scenes.length - 1]?.kind).toBe("outro");
    }, 30_000);
  });
});
