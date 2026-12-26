import { parseRenderConfig } from "../schema/index.js";
import type { RenderConfig, RollTapeTelemetry } from "../schema/index.js";
import { clamp } from "./bezier.js";
import { solveCameraTimeline } from "./camera-engine.js";
import { CursorEngine } from "./cursor-engine.js";
import type {
  CaptionFrameState,
  KeystrokeHudState,
  MotionFrame,
  MotionTimeline,
} from "./types.js";

interface KeystrokeSegment {
  startMs: number;
  endMs: number;
  label: string;
  isShortcut: boolean;
}

const HUD_HOLD_MS = 950;
const HUD_FADE_IN_MS = 120;
const HUD_FADE_OUT_MS = 220;
const CAPTION_FADE_MS = 260;

function buildKeystrokeSegments(telemetry: RollTapeTelemetry): KeystrokeSegment[] {
  const keyEvents = telemetry.events.filter((e) => e.type === "key");
  const segments: KeystrokeSegment[] = [];

  let typingBuffer = "";
  let typingStartMs = 0;
  let lastTypingMs = -10_000;

  const flushTyping = () => {
    if (typingBuffer.length > 0) {
      const display = typingBuffer.length > 26 ? `…${typingBuffer.slice(-25)}` : typingBuffer;
      segments.push({
        startMs: typingStartMs,
        endMs: lastTypingMs + HUD_HOLD_MS,
        label: display,
        isShortcut: false,
      });
      typingBuffer = "";
    }
  };

  for (const ev of keyEvents) {
    if (!ev.isTyping || ev.modifiers.length > 0 || ev.key.length > 1) {
      flushTyping();
      segments.push({
        startMs: ev.tMs,
        endMs: ev.tMs + HUD_HOLD_MS,
        label: ev.display,
        isShortcut: true,
      });
    } else {
      if (typingBuffer.length === 0 || ev.tMs - lastTypingMs > 650) {
        flushTyping();
        typingStartMs = ev.tMs;
      }
      typingBuffer += ev.key;
      lastTypingMs = ev.tMs;
    }
  }
  flushTyping();

  return segments;
}

function evaluateKeystrokeHud(
  segments: readonly KeystrokeSegment[],
  tMs: number,
  enabled: boolean,
): KeystrokeHudState {
  if (!enabled) {
    return { visible: false, label: "", isShortcut: false, opacity: 0 };
  }

  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i]!;
    if (tMs >= seg.startMs && tMs <= seg.endMs) {
      const inFactor = clamp((tMs - seg.startMs) / HUD_FADE_IN_MS, 0, 1);
      const outFactor = clamp((seg.endMs - tMs) / HUD_FADE_OUT_MS, 0, 1);
      const opacity = Math.round(Math.min(inFactor, outFactor) * 1000) / 1000;
      return {
        visible: opacity > 0.01,
        label: seg.label,
        isShortcut: seg.isShortcut,
        opacity,
      };
    }
  }

  return { visible: false, label: "", isShortcut: false, opacity: 0 };
}

function evaluateCaption(
  telemetry: RollTapeTelemetry,
  tMs: number,
  enabled: boolean,
): CaptionFrameState {
  if (!enabled) {
    return { visible: false, sceneId: "", text: "", opacity: 0, translateYPx: 10 };
  }

  for (const scene of telemetry.scenes) {
    if (!scene.caption) continue;
    if (tMs >= scene.startMs && tMs <= scene.endMs) {
      const inFactor = clamp((tMs - scene.startMs) / CAPTION_FADE_MS, 0, 1);
      const outFactor = clamp((scene.endMs - tMs) / CAPTION_FADE_MS, 0, 1);
      const opacity = Math.round(Math.min(inFactor, outFactor) * 1000) / 1000;
      const translateYPx = Math.round((1 - inFactor) * 10 * 100) / 100;
      return {
        visible: opacity > 0.01,
        sceneId: scene.id,
        text: scene.caption,
        opacity,
        translateYPx,
      };
    }
  }

  return { visible: false, sceneId: "", text: "", opacity: 0, translateYPx: 10 };
}

export function computeMotionTimeline(
  telemetry: RollTapeTelemetry,
  rawConfig?: Partial<RenderConfig>,
): MotionTimeline {
  const config = parseRenderConfig(rawConfig);
  const fps = config.fps;
  const durationMs = telemetry.capture.durationMs;
  const totalFrames = Math.max(1, Math.ceil((durationMs / 1000) * fps));
  const dtMs = 1000 / fps;

  const cursorEngine = new CursorEngine(telemetry, config.cursor);
  const { cameraFrames, zoomImpulses } = solveCameraTimeline(
    telemetry,
    config.zoom,
    fps,
    totalFrames,
  );
  const keystrokeSegments = buildKeystrokeSegments(telemetry);

  const frames: MotionFrame[] = [];
  for (let frame = 0; frame < totalFrames; frame += 1) {
    const tMs = Math.round((frame / fps) * 1000 * 100) / 100;
    const camera = cameraFrames[frame]!;
    const cursor = cursorEngine.evaluateFrame(tMs, dtMs);
    const keystrokeHud = evaluateKeystrokeHud(keystrokeSegments, tMs, config.keystrokes);
    const caption = evaluateCaption(telemetry, tMs, config.captions);

    frames.push({
      frame,
      tMs,
      cursor,
      camera,
      keystrokeHud,
      caption,
    });
  }

  return {
    fps,
    totalFrames,
    durationMs,
    viewportWidth: telemetry.capture.viewportWidth,
    viewportHeight: telemetry.capture.viewportHeight,
    frames,
    zoomImpulses,
  };
}
