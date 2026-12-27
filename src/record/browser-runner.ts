import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { chromium } from "playwright";
import type { Locator, Page } from "playwright";
import { parsePlan, serializeStableJson } from "../schema/index.js";
import type { BoundingBox, PlanStep } from "../schema/index.js";
import { checkFfmpegAvailable, normalizeVideoToCfr60 } from "./media-normalizer.js";
import {
  TelemetryCollector,
  computeEvenVideoSize,
  formatKeyDisplay,
} from "./telemetry-collector.js";
import { RecordingError } from "./types.js";
import type { RecordOptions, RecordResult } from "./types.js";

const HIDE_CURSOR_CSS = "*, *::before, *::after { cursor: none !important; }";
const HIDE_CURSOR_INIT_SCRIPT = `(() => {
  function apply() {
    if (!document.head) return;
    if (document.getElementById("__rolltape_hide_cursor__")) return;
    const style = document.createElement("style");
    style.id = "__rolltape_hide_cursor__";
    style.textContent = ${JSON.stringify(HIDE_CURSOR_CSS)};
    document.head.appendChild(style);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", apply, { once: true });
  } else {
    apply();
  }
})();`;

async function injectCursorHide(page: Page): Promise<void> {
  try {
    await page.addStyleTag({ content: HIDE_CURSOR_CSS });
  } catch {
    // Fallback script already runs on init; ignore transient style errors
  }
}

async function resolveVisibleBox(
  page: Page,
  selector: string,
  timeoutMs: number,
): Promise<{ locator: Locator; box: BoundingBox; centerX: number; centerY: number }> {
  const locator = page.locator(selector).first();
  await locator.waitFor({ state: "visible", timeout: timeoutMs });
  await locator.scrollIntoViewIfNeeded({ timeout: timeoutMs });
  const rawBox = await locator.boundingBox({ timeout: timeoutMs });
  if (!rawBox || rawBox.width <= 0 || rawBox.height <= 0) {
    throw new Error(`Element "${selector}" has no visible bounding box.`);
  }
  const box: BoundingBox = {
    x: Math.round(rawBox.x * 100) / 100,
    y: Math.round(rawBox.y * 100) / 100,
    width: Math.round(rawBox.width * 100) / 100,
    height: Math.round(rawBox.height * 100) / 100,
  };
  return {
    locator,
    box,
    centerX: Math.round((box.x + box.width / 2) * 100) / 100,
    centerY: Math.round((box.y + box.height / 2) * 100) / 100,
  };
}

function resolveNavigateUrl(baseUrl: string, target: string): string {
  if (target.startsWith("/")) {
    return new URL(target, baseUrl).toString();
  }
  return target;
}

export async function recordFlow(options: RecordOptions): Promise<RecordResult> {
  const plan = parsePlan(options.plan);
  const fps = options.fps ?? 60;
  const stepTimeoutMs = options.stepTimeoutMs ?? 12_000;
  const workDir = path.resolve(options.workDir);
  const rawVideoFile = "raw.mp4";
  const rawVideoPath = path.join(workDir, rawVideoFile);
  const planPath = path.join(workDir, "rolltape.plan.json");
  const telemetryPath = path.join(workDir, "telemetry.json");
  const tmpVideoDir = path.join(workDir, "_tmp_video");

  const ffmpegStatus = await checkFfmpegAvailable();
  if (!ffmpegStatus.available) {
    throw new RecordingError(
      "FFMPEG_MISSING",
      "FFmpeg and ffprobe are required on PATH to normalize 60fps recordings. Install FFmpeg and retry.",
    );
  }

  await mkdir(tmpVideoDir, { recursive: true });
  await writeFile(planPath, serializeStableJson(plan), "utf8");

  const videoSize = computeEvenVideoSize(plan.viewport, options.maxVideoWidth ?? 1920);

  let browser;
  let context;
  let recordedWebmPath: string | undefined;
  let trimStartSec = 0;
  let collector: TelemetryCollector | undefined;
  let elapsedMs = 0;

  try {
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({
      viewport: {
        width: plan.viewport.width,
        height: plan.viewport.height,
      },
      deviceScaleFactor: plan.viewport.deviceScaleFactor,
      recordVideo: {
        dir: tmpVideoDir,
        size: videoSize,
      },
    });

    await context.addInitScript({ content: HIDE_CURSOR_INIT_SCRIPT });

    const page = await context.newPage();
    const videoStartPerfMs = performance.now();

    try {
      await page.goto(plan.meta.url, { waitUntil: "domcontentloaded", timeout: stepTimeoutMs });
    } catch (err) {
      throw new RecordingError(
        "NAVIGATION_FAILED",
        `Could not open ${plan.meta.url} for recording. Ensure your app server is running.`,
        err,
      );
    }

    try {
      await page.waitForLoadState("networkidle", { timeout: 2500 });
    } catch {
      // Non-fatal settle for HMR/SSE dev servers
    }
    await injectCursorHide(page);
    await page.waitForTimeout(250);

    // Anchor tMs = 0 right after initial page load so pre-roll blank screen is trimmed out
    const anchorPerfMs = performance.now();
    trimStartSec = Math.max(0, (anchorPerfMs - videoStartPerfMs) / 1000);
    const nowMs = () => Math.max(0, performance.now() - anchorPerfMs);

    collector = new TelemetryCollector({
      url: plan.meta.url,
      viewport: plan.viewport,
      fps,
      rawVideoFile,
      recordingStartEpochMs: Date.now(),
    });

    const executeStep = async (
      sceneId: string,
      stepIndex: number,
      step: PlanStep,
      sceneFocusZoom: number,
    ): Promise<void> => {
      try {
        switch (step.action) {
          case "wait": {
            await page.waitForTimeout(step.ms);
            break;
          }

          case "hover": {
            const { box, centerX, centerY } = await resolveVisibleBox(
              page,
              step.selector,
              stepTimeoutMs,
            );
            collector!.pushEvent({ type: "pointer", tMs: nowMs(), x: centerX, y: centerY });
            await page.mouse.move(centerX, centerY, { steps: 6 });
            collector!.pushEvent({
              type: "hover",
              tMs: nowMs(),
              x: centerX,
              y: centerY,
              selector: step.selector,
              label: step.label,
              targetBox: box,
              zoomHint: step.zoom,
              spotlight: step.spotlight,
            });
            await page.waitForTimeout(step.durationMs);
            break;
          }

          case "click": {
            const { box, centerX, centerY } = await resolveVisibleBox(
              page,
              step.selector,
              stepTimeoutMs,
            );
            collector!.pushEvent({ type: "pointer", tMs: nowMs(), x: centerX, y: centerY });
            await page.mouse.move(centerX, centerY, { steps: 8 });
            await page.mouse.click(centerX, centerY);
            collector!.pushEvent({
              type: "click",
              tMs: nowMs(),
              x: centerX,
              y: centerY,
              button: "left",
              selector: step.selector,
              label: step.label,
              targetBox: box,
              zoomHint: step.zoom ?? sceneFocusZoom,
              spotlight: step.spotlight,
            });
            if (step.settleMs > 0) {
              await page.waitForTimeout(step.settleMs);
            }
            break;
          }

          case "type": {
            const { locator, box, centerX, centerY } = await resolveVisibleBox(
              page,
              step.selector,
              stepTimeoutMs,
            );
            await locator.click({ timeout: stepTimeoutMs });
            collector!.pushEvent({
              type: "focus",
              tMs: nowMs(),
              selector: step.selector,
              targetBox: box,
              zoomHint: step.zoom ?? sceneFocusZoom,
              spotlight: step.spotlight,
            });
            collector!.pushEvent({ type: "pointer", tMs: nowMs(), x: centerX, y: centerY });

            if (step.clear) {
              await locator.fill("", { timeout: stepTimeoutMs });
            }

            for (const char of step.text) {
              await page.keyboard.type(char);
              collector!.pushEvent({
                type: "key",
                tMs: nowMs(),
                key: char,
                display: formatKeyDisplay(char),
                modifiers: [],
                isTyping: true,
              });
              if (step.delayMs > 0) {
                await page.waitForTimeout(step.delayMs);
              }
            }

            if (step.settleMs > 0) {
              await page.waitForTimeout(step.settleMs);
            }
            break;
          }

          case "press": {
            const combo =
              step.modifiers.length > 0 ? [...step.modifiers, step.key].join("+") : step.key;
            await page.keyboard.press(combo);
            collector!.pushEvent({
              type: "key",
              tMs: nowMs(),
              key: step.key,
              display: formatKeyDisplay(step.key, step.modifiers),
              modifiers: step.modifiers,
              isTyping: false,
            });
            if (step.settleMs > 0) {
              await page.waitForTimeout(step.settleMs);
            }
            break;
          }

          case "scroll": {
            const chunks = step.smooth ? 10 : 1;
            const stepDx = step.deltaX / chunks;
            const stepDy = step.deltaY / chunks;
            for (let i = 0; i < chunks; i += 1) {
              const pos = await page.evaluate(
                ({ dx, dy, sel }: { dx: number; dy: number; sel?: string }) => {
                  if (sel) {
                    const target = document.querySelector(sel);
                    if (target) {
                      target.scrollBy(dx, dy);
                      return { scrollX: target.scrollLeft, scrollY: target.scrollTop };
                    }
                  }
                  window.scrollBy(dx, dy);
                  return { scrollX: window.scrollX, scrollY: window.scrollY };
                },
                { dx: stepDx, dy: stepDy, sel: step.selector },
              );
              collector!.pushEvent({
                type: "scroll",
                tMs: nowMs(),
                scrollX: Math.round(pos.scrollX),
                scrollY: Math.round(pos.scrollY),
                deltaX: Math.round(stepDx),
                deltaY: Math.round(stepDy),
              });
              if (step.smooth) {
                await page.waitForTimeout(32);
              }
            }
            if (step.settleMs > 0) {
              await page.waitForTimeout(step.settleMs);
            }
            break;
          }

          case "navigate": {
            const targetUrl = resolveNavigateUrl(plan.meta.url, step.url);
            await page.goto(targetUrl, { waitUntil: step.waitUntil, timeout: stepTimeoutMs });
            await injectCursorHide(page);
            if (step.settleMs > 0) {
              await page.waitForTimeout(step.settleMs);
            }
            break;
          }
        }
      } catch (err) {
        const selectorInfo = "selector" in step && step.selector ? ` (${step.selector})` : "";
        throw new RecordingError(
          "STEP_FAILED",
          `Recording step failed in scene "${sceneId}" step #${stepIndex} [${step.action}${selectorInfo}]: ${err instanceof Error ? err.message : String(err)}`,
          err,
        );
      }
    };

    for (const scene of plan.scenes) {
      collector.beginScene({
        id: scene.id,
        kind: scene.kind,
        layout: scene.layout,
        transition: scene.transition,
        title: scene.title,
        headline: scene.headline,
        accentWord: scene.accentWord,
        subtitle: scene.subtitle,
        ctaLabel: scene.ctaLabel,
        titleAnimation: scene.titleAnimation,
        durationMs: scene.durationMs,
        caption: scene.caption,
        narration: scene.narration,
        overlays: scene.overlays,
        stat: scene.stat,
        toggleHero: scene.toggleHero,
        startMs: nowMs(),
      });

      if (scene.kind === "recording") {
        for (let i = 0; i < scene.steps.length; i += 1) {
          const step = scene.steps[i];
          if (!step) continue;
          await executeStep(scene.id, i, step, scene.camera.focusZoom);
        }
      }

      collector.endScene(scene.id, nowMs());
    }

    // Small tail buffer so final action/caption doesn't cut abruptly
    await page.waitForTimeout(200);
    elapsedMs = nowMs();

    const videoHandle = page.video();
    await page.close();
    await context.close();
    context = undefined;
    if (videoHandle) {
      recordedWebmPath = await videoHandle.path();
    }
  } finally {
    if (context) {
      await context.close().catch(() => {});
    }
    if (browser) {
      await browser.close().catch(() => {});
    }
  }

  if (!recordedWebmPath || !collector) {
    throw new RecordingError(
      "NORMALIZE_FAILED",
      "Playwright did not produce a raw video recording file.",
    );
  }

  const probe = await normalizeVideoToCfr60({
    inputPath: recordedWebmPath,
    outputPath: rawVideoPath,
    fps,
    trimStartSec,
  });

  if (!options.keepRawWebm) {
    await rm(tmpVideoDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }

  const finalDurationMs = probe.durationMs > 0 ? probe.durationMs : Math.round(elapsedMs);
  const telemetry = collector.finalize(finalDurationMs);
  await writeFile(telemetryPath, serializeStableJson(telemetry), "utf8");

  return {
    sessionDir: workDir,
    planPath,
    rawVideoPath,
    telemetryPath,
    telemetry,
    probe,
  };
}
