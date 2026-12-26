import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  RecordingError,
  TelemetryCollector,
  checkFfmpegAvailable,
  computeEvenVideoSize,
  formatKeyDisplay,
  probeMedia,
  recordFlow,
} from "../src/record/index.js";
import { DEFAULT_VIEWPORT, SCHEMA_VERSION, parsePlan, parseTelemetry } from "../src/schema/index.js";

const INTERACTIVE_FIXTURE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>PulseBoard Live Recording Fixture</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 0; padding: 32px; background: #0f172a; color: #f8fafc; min-height: 1600px; }
      .row { display: flex; gap: 12px; align-items: center; margin-bottom: 24px; }
      button { background: #6366f1; color: #fff; border: 0; border-radius: 8px; padding: 10px 18px; font-weight: 600; }
      input { padding: 10px 14px; border-radius: 8px; border: 1px solid #475569; background: #1e293b; color: #f8fafc; width: 280px; }
      #log { margin-top: 20px; padding: 16px; border-radius: 10px; background: #1e293b; min-height: 80px; }
    </style>
  </head>
  <body>
    <h1>PulseBoard Workspace</h1>
    <div class="row">
      <button data-testid="new-task-btn" onclick="document.getElementById('status').textContent = 'Composer Ready'">New Task</button>
      <input data-testid="task-input" placeholder="Task title..." />
      <button data-testid="tab-analytics" onclick="document.getElementById('status').textContent = 'Analytics Open'">Analytics</button>
    </div>
    <div id="log">Status: <span id="status">Idle</span></div>
  </body>
</html>`;

describe("U04 telemetry collector & recording helpers", () => {
  it("computes even video dimensions clamped to viewport bounds to prevent gray padding", () => {
    const size = computeEvenVideoSize({ width: 1440, height: 900, deviceScaleFactor: 2 }, 1920);
    expect(size.width).toBe(1440);
    expect(size.height).toBe(900);
    expect(size.width % 2).toBe(0);
    expect(size.height % 2).toBe(0);

    const downscaled = computeEvenVideoSize({ width: 1440, height: 900, deviceScaleFactor: 2 }, 1280);
    expect(downscaled.width).toBe(1280);
    expect(downscaled.height).toBe(800);

    const oddViewport = computeEvenVideoSize({ width: 1365, height: 767, deviceScaleFactor: 2 }, 1500);
    expect(oddViewport.width).toBeLessThanOrEqual(1365);
    expect(oddViewport.width % 2).toBe(0);
    expect(oddViewport.height % 2).toBe(0);
  });

  it("formats keyboard shortcuts and special keys cleanly", () => {
    expect(formatKeyDisplay("k", ["Meta"])).toBe("⌘ K");
    expect(formatKeyDisplay("Enter")).toBe("↵");
    expect(formatKeyDisplay("Escape")).toBe("Esc");
    expect(formatKeyDisplay("p", ["Meta", "Shift"])).toBe("⌘ ⇧ P");
  });

  it("enforces monotonic timestamps and produces schema-valid telemetry", () => {
    const collector = new TelemetryCollector({
      url: "http://localhost:3000",
      viewport: DEFAULT_VIEWPORT,
      fps: 60,
      rawVideoFile: "raw.mp4",
      recordingStartEpochMs: 1_798_325_100_000,
    });

    collector.beginScene({ id: "s1", title: "Intro", startMs: 0 });
    collector.pushEvent({ type: "pointer", tMs: 500, x: 100, y: 120 });
    // Out-of-order raw clock reading gets clamped to 500ms
    collector.pushEvent({ type: "click", tMs: 420, x: 100, y: 120, button: "left" });
    collector.endScene("s1", 1000);

    const telemetry = collector.finalize(1200);
    expect(parseTelemetry(telemetry).events[2]?.tMs).toBe(500);
    expect(telemetry.capture.durationMs).toBe(1200);
  });
});

describe("U04 Playwright 2x Retina recorder & FFmpeg CFR 60fps integration", () => {
  let server: http.Server;
  let baseUrl: string;
  let tmpWorkDir: string;

  beforeAll(async () => {
    server = http.createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(INTERACTIVE_FIXTURE_HTML);
    });
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
    tmpWorkDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u04-"));
  });

  afterAll(async () => {
    await rm(tmpWorkDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("records a plan into CFR 60fps raw.mp4 and synchronized telemetry.json", async () => {
    const ffmpeg = await checkFfmpegAvailable();
    expect(ffmpeg.available).toBe(true);

    const plan = parsePlan({
      version: SCHEMA_VERSION,
      meta: {
        title: "PulseBoard Test Recording",
        url: baseUrl,
      },
      viewport: { width: 1280, height: 720, deviceScaleFactor: 2 },
      scenes: [
        {
          id: "scene-1-interact",
          title: "Create Task",
          caption: "Fast keyboard-first task capture.",
          steps: [
            { action: "wait", ms: 200 },
            { action: "hover", selector: '[data-testid="new-task-btn"]', durationMs: 150 },
            { action: "click", selector: '[data-testid="new-task-btn"]', label: "New Task", zoom: 1.6, settleMs: 150 },
            { action: "type", selector: '[data-testid="task-input"]', text: "Ship", delayMs: 25, settleMs: 120 },
            { action: "press", key: "Enter", settleMs: 120 },
            { action: "scroll", deltaY: 240, smooth: true, settleMs: 120 },
          ],
        },
      ],
    });

    const sessionDir = path.join(tmpWorkDir, "session-1");
    const result = await recordFlow({
      plan,
      workDir: sessionDir,
      fps: 60,
      maxVideoWidth: 1280,
    });

    const probe = await probeMedia(result.rawVideoPath);
    expect(probe.codec).toBe("h264");
    expect(probe.fps).toBe(60);
    expect(probe.width % 2).toBe(0);
    expect(probe.height % 2).toBe(0);
    expect(probe.durationMs).toBeGreaterThan(400);

    const diskTelemetry = parseTelemetry(JSON.parse(await readFile(result.telemetryPath, "utf8")));
    expect(diskTelemetry.scenes).toHaveLength(1);
    const eventTypes = new Set(diskTelemetry.events.map((e) => e.type));
    expect(eventTypes.has("scene")).toBe(true);
    expect(eventTypes.has("hover")).toBe(true);
    expect(eventTypes.has("click")).toBe(true);
    expect(eventTypes.has("focus")).toBe(true);
    expect(eventTypes.has("key")).toBe(true);
    expect(eventTypes.has("scroll")).toBe(true);

    // Verify keystroke count matches typed "Ship" (4) + Enter (1)
    const keyEvents = diskTelemetry.events.filter((e) => e.type === "key");
    expect(keyEvents.length).toBe(5);
  }, 45_000);

  it("throws typed RecordingError when a selector is missing", async () => {
    const badPlan = parsePlan({
      version: SCHEMA_VERSION,
      meta: { title: "Missing Selector", url: baseUrl },
      scenes: [
        {
          id: "scene-missing",
          title: "Fail",
          steps: [{ action: "click", selector: '[data-testid="does-not-exist"]' }],
        },
      ],
    });

    await expect(
      recordFlow({
        plan: badPlan,
        workDir: path.join(tmpWorkDir, "session-fail"),
        stepTimeoutMs: 1200,
      }),
    ).rejects.toThrow(RecordingError);
  }, 20_000);
});
