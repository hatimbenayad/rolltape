import {
  DEFAULT_CURSOR_PHYSICS,
  DEFAULT_ZOOM_PHYSICS,
  parseRenderConfig,
} from "../schema/index.js";
import type {
  CursorPhysicsConfig,
  RenderConfig,
  RollTapeTelemetry,
  ZoomPhysicsConfig,
} from "../schema/index.js";
import { clamp } from "./bezier.js";
import { solveCameraTimeline } from "./camera-engine.js";
import { createNeutralCamera3D, solveCamera3DTimeline } from "./camera3d.js";
import { CursorEngine } from "./cursor-engine.js";
import { createInactiveSpotlight, solveSpotlightTimeline } from "./spotlight-engine.js";
import { solveTransitionTimeline } from "./transitions.js";
import type { SceneTransitionSeam } from "./transitions.js";
import type {
  CaptionFrameState,
  InteractionImpulse,
  KeystrokeHudState,
  MotionFrame,
  MotionTimeline,
  SceneFrameMeta,
  TimelineSceneSegment,
  TitleImpulse,
  ZoomImpulse,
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
const DEFAULT_INTERSTITIAL_MS = 1800;

function resolveEffectivePhysics(
  config: RenderConfig,
  rawConfig?: Partial<RenderConfig>,
): { cursor: CursorPhysicsConfig; zoom: ZoomPhysicsConfig } {
  if (config.pacing !== "launch") {
    return { cursor: config.cursor, zoom: config.zoom };
  }

  const hasCustomZoom = rawConfig?.zoom !== undefined;
  const hasCustomCursor = rawConfig?.cursor !== undefined;

  const zoom: ZoomPhysicsConfig = hasCustomZoom
    ? config.zoom
    : {
        ...DEFAULT_ZOOM_PHYSICS,
        ...config.zoom,
        stiffness: 210,
        damping: 24,
        holdMs: 760,
        mergeWindowMs: 950,
        maxZoom: Math.max(config.zoom.maxZoom, 2.8),
      };

  const cursor: CursorPhysicsConfig = hasCustomCursor
    ? config.cursor
    : {
        ...DEFAULT_CURSOR_PHYSICS,
        ...config.cursor,
        minTravelMs: 160,
        maxTravelMs: 420,
      };

  return { cursor, zoom };
}

function isInterstitialSceneKind(kind: string | undefined): boolean {
  return (
    kind === "title" ||
    kind === "outro" ||
    kind === "stat" ||
    kind === "toggle-hero" ||
    kind === "cta-click"
  );
}

function buildSceneSegments(
  telemetry: RollTapeTelemetry,
  fps: number,
): {
  segments: TimelineSceneSegment[];
  totalDurationMs: number;
  titleImpulses: TitleImpulse[];
  interactionImpulses: InteractionImpulse[];
  seams: SceneTransitionSeam[];
} {
  const rawScenes = telemetry.scenes;
  const captureDurationMs = telemetry.capture.durationMs;

  if (rawScenes.length === 0) {
    const outDurationFrames = Math.max(1, Math.ceil((captureDurationMs / 1000) * fps));
    return {
      segments: [
        {
          id: "recording-default",
          kind: "recording",
          layout: "center",
          transition: "none",
          title: "Recording",
          outStartMs: 0,
          outEndMs: captureDurationMs,
          outStartFrame: 0,
          outDurationFrames,
          videoStartMs: 0,
          videoEndMs: captureDurationMs,
        },
      ],
      totalDurationMs: captureDurationMs,
      titleImpulses: [],
      interactionImpulses: [],
      seams: [],
    };
  }

  const lastRecordingIndex = (() => {
    for (let i = rawScenes.length - 1; i >= 0; i -= 1) {
      const k = rawScenes[i]!.kind ?? "recording";
      if (k === "recording") return i;
    }
    return -1;
  })();

  const segments: TimelineSceneSegment[] = [];
  const titleImpulses: TitleImpulse[] = [];
  const interactionImpulses: InteractionImpulse[] = [];
  const seams: SceneTransitionSeam[] = [];
  let outCursorMs = 0;

  for (let i = 0; i < rawScenes.length; i += 1) {
    const scene = rawScenes[i]!;
    const kind = scene.kind ?? "recording";
    const layout = scene.layout ?? "center";
    const transition = scene.transition ?? "none";

    if (i > 0 && transition !== "none") {
      seams.push({ tMs: outCursorMs, kind: transition });
    }

    if (isInterstitialSceneKind(kind)) {
      const durMs = scene.durationMs ?? DEFAULT_INTERSTITIAL_MS;
      const outStartMs = outCursorMs;
      const outEndMs = outStartMs + durMs;
      const outStartFrame = Math.round((outStartMs / 1000) * fps);
      const outDurationFrames = Math.max(1, Math.round((durMs / 1000) * fps));

      segments.push({
        id: scene.id,
        kind,
        layout,
        transition,
        title: scene.title,
        headline: scene.headline ?? scene.title,
        accentWord: scene.accentWord,
        subtitle: scene.subtitle,
        ctaLabel: scene.ctaLabel,
        titleAnimation: scene.titleAnimation ?? (kind === "title" ? "caret-type" : "blur-reveal"),
        caption: scene.caption,
        narration: scene.narration,
        overlays: scene.overlays,
        stat: scene.stat,
        toggleHero: scene.toggleHero,
        outStartMs,
        outEndMs,
        outStartFrame,
        outDurationFrames,
        videoStartMs: null,
        videoEndMs: null,
      });

      titleImpulses.push({
        tMs: Math.round(outStartMs),
        frame: outStartFrame,
        sceneId: scene.id,
        kind: kind === "outro" || kind === "cta-click" ? "outro" : "title",
      });

      if (kind === "toggle-hero" || kind === "cta-click") {
        const hitMs = Math.round(outStartMs + durMs * 0.52);
        interactionImpulses.push({
          tMs: hitMs,
          frame: Math.round((hitMs / 1000) * fps),
          sceneId: scene.id,
          kind: kind === "toggle-hero" ? "toggle" : "click",
        });
      } else if (kind === "stat") {
        const popMs = Math.round(outStartMs + durMs * 0.45);
        interactionImpulses.push({
          tMs: popMs,
          frame: Math.round((popMs / 1000) * fps),
          sceneId: scene.id,
          kind: "stat-pop",
        });
      }

      outCursorMs = outEndMs;
    } else {
      const videoStartMs = scene.startMs;
      const videoEndMs =
        i === lastRecordingIndex
          ? Math.max(scene.endMs, captureDurationMs)
          : Math.max(scene.startMs, scene.endMs);
      const rawDurMs = Math.max(100, videoEndMs - videoStartMs);
      const durMs = Math.max(rawDurMs, scene.durationMs ?? 0);
      const outStartMs = outCursorMs;
      const outEndMs = outStartMs + durMs;
      const outStartFrame = Math.round((outStartMs / 1000) * fps);
      const outDurationFrames = Math.max(1, Math.round((durMs / 1000) * fps));

      segments.push({
        id: scene.id,
        kind: "recording",
        layout,
        transition,
        title: scene.title,
        headline: scene.headline,
        accentWord: scene.accentWord,
        subtitle: scene.subtitle,
        ctaLabel: scene.ctaLabel,
        titleAnimation: scene.titleAnimation,
        caption: scene.caption,
        narration: scene.narration,
        overlays: scene.overlays,
        stat: scene.stat,
        toggleHero: scene.toggleHero,
        outStartMs,
        outEndMs,
        outStartFrame,
        outDurationFrames,
        videoStartMs,
        videoEndMs,
      });
      outCursorMs = outEndMs;
    }
  }

  return {
    segments,
    totalDurationMs: Math.max(100, outCursorMs),
    titleImpulses,
    interactionImpulses,
    seams,
  };
}

function findSegmentAt(
  segments: readonly TimelineSceneSegment[],
  tMs: number,
): TimelineSceneSegment {
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i]!;
    if (tMs >= seg.outStartMs && tMs < seg.outEndMs) {
      return seg;
    }
  }
  return segments[segments.length - 1]!;
}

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
  videoTimeMs: number | null,
  enabled: boolean,
): KeystrokeHudState {
  if (!enabled || videoTimeMs === null) {
    return { visible: false, label: "", isShortcut: false, opacity: 0 };
  }

  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i]!;
    if (videoTimeMs >= seg.startMs && videoTimeMs <= seg.endMs) {
      const inFactor = clamp((videoTimeMs - seg.startMs) / HUD_FADE_IN_MS, 0, 1);
      const outFactor = clamp((seg.endMs - videoTimeMs) / HUD_FADE_OUT_MS, 0, 1);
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

function evaluateCaptionForSegment(
  seg: TimelineSceneSegment,
  tMs: number,
  enabled: boolean,
): CaptionFrameState {
  if (!enabled || seg.kind !== "recording" || !seg.caption) {
    return { visible: false, sceneId: "", text: "", opacity: 0, translateYPx: 10 };
  }

  const inFactor = clamp((tMs - seg.outStartMs) / CAPTION_FADE_MS, 0, 1);
  const outFactor = clamp((seg.outEndMs - tMs) / CAPTION_FADE_MS, 0, 1);
  const opacity = Math.round(Math.min(inFactor, outFactor) * 1000) / 1000;
  const translateYPx = Math.round((1 - inFactor) * 10 * 100) / 100;
  return {
    visible: opacity > 0.01,
    sceneId: seg.id,
    text: seg.caption,
    opacity,
    translateYPx,
  };
}

function mapVideoMsToOutputMs(
  segments: readonly TimelineSceneSegment[],
  videoMs: number,
): number {
  for (const seg of segments) {
    if (seg.videoStartMs !== null && seg.videoEndMs !== null) {
      if (videoMs >= seg.videoStartMs && videoMs <= seg.videoEndMs) {
        const videoSpan = Math.max(1, seg.videoEndMs - seg.videoStartMs);
        const outSpan = Math.max(1, seg.outEndMs - seg.outStartMs);
        return seg.outStartMs + ((videoMs - seg.videoStartMs) / videoSpan) * outSpan;
      }
    }
  }
  return videoMs;
}

export function computeMotionTimeline(
  telemetry: RollTapeTelemetry,
  rawConfig?: Partial<RenderConfig>,
): MotionTimeline {
  const config = parseRenderConfig(rawConfig);
  const fps = config.fps;
  const dtMs = 1000 / fps;
  const { cursor: cursorCfg, zoom: zoomCfg } = resolveEffectivePhysics(config, rawConfig);

  const { segments, totalDurationMs, titleImpulses, interactionImpulses, seams } =
    buildSceneSegments(telemetry, fps);
  const totalFrames = Math.max(1, Math.ceil((totalDurationMs / 1000) * fps));

  // Pre-solve video-domain trajectories across source recording frames
  const sourceTotalFrames = Math.max(1, Math.ceil((telemetry.capture.durationMs / 1000) * fps));
  const cursorEngine = new CursorEngine(telemetry, cursorCfg);
  const { cameraFrames: srcCameraFrames, zoomImpulses: srcZoomImpulses } = solveCameraTimeline(
    telemetry,
    zoomCfg,
    fps,
    sourceTotalFrames,
  );
  const srcCamera3DFrames = solveCamera3DTimeline(
    telemetry,
    config.camera3d,
    fps,
    sourceTotalFrames,
  );
  const srcSpotlightFrames = solveSpotlightTimeline(
    telemetry,
    config.spotlight,
    fps,
    sourceTotalFrames,
  );
  const { transitionFrames, transitionImpulses } = solveTransitionTimeline(
    seams,
    fps,
    totalFrames,
  );
  const keystrokeSegments = buildKeystrokeSegments(telemetry);

  // Remap zoom impulses from source video clock -> stitched output timeline clock
  const zoomImpulses: ZoomImpulse[] = srcZoomImpulses.map((imp) => {
    const outMs = Math.round(mapVideoMsToOutputMs(segments, imp.tMs));
    return {
      ...imp,
      tMs: outMs,
      frame: Math.round((outMs / 1000) * fps),
    };
  });

  const neutralCam = {
    scale: 1,
    focusX: 0.5,
    focusY: 0.5,
    translateXRatio: 0,
    translateYRatio: 0,
    zoomVelocity: 0,
  };
  const neutralCam3d = createNeutralCamera3D(config.camera3d.perspectivePx);
  const inactiveSpotlight = createInactiveSpotlight();

  const frames: MotionFrame[] = [];
  for (let frame = 0; frame < totalFrames; frame += 1) {
    const tMs = Math.round((frame / fps) * 1000 * 100) / 100;
    const seg = findSegmentAt(segments, tMs);
    const segSpan = Math.max(1, seg.outEndMs - seg.outStartMs);
    const progress = Math.round(clamp((tMs - seg.outStartMs) / segSpan, 0, 1) * 10_000) / 10_000;

    const elapsedMs = Math.max(0, Math.round((tMs - seg.outStartMs) * 100) / 100);
    const sceneMeta: SceneFrameMeta = {
      id: seg.id,
      kind: seg.kind,
      layout: seg.layout,
      title: seg.title,
      headline: seg.headline,
      accentWord: seg.accentWord,
      subtitle: seg.subtitle,
      ctaLabel: seg.ctaLabel,
      titleAnimation: seg.titleAnimation,
      overlays: seg.overlays,
      stat: seg.stat,
      toggleHero: seg.toggleHero,
      progress,
      elapsedMs,
    };

    const isRecording = seg.kind === "recording" && seg.videoStartMs !== null;
    const segVideoSpan =
      seg.videoStartMs !== null && seg.videoEndMs !== null
        ? Math.max(0, seg.videoEndMs - seg.videoStartMs)
        : 0;
    const videoTimeMs = isRecording
      ? Math.round((seg.videoStartMs! + progress * segVideoSpan) * 100) / 100
      : null;

    const srcFrameIdx =
      videoTimeMs !== null
        ? Math.max(0, Math.min(Math.round((videoTimeMs / 1000) * fps), sourceTotalFrames - 1))
        : 0;

    const baseCamera = isRecording ? srcCameraFrames[srcFrameIdx]! : neutralCam;
    const baseCamera3d = isRecording ? srcCamera3DFrames[srcFrameIdx]! : neutralCam3d;

    // Continuous kinetic 3D dolly drift for aggressive macro-card & tilted-bleed layouts
    let camera = baseCamera;
    let camera3d = baseCamera3d;
    if (isRecording && (seg.layout === "macro-card" || seg.layout === "tilted-bleed")) {
      const driftBoost = seg.layout === "macro-card" ? 1.28 + progress * 0.08 : 1.04 + progress * 0.07;
      camera = {
        ...baseCamera,
        scale: Math.round(Math.min(3.2, baseCamera.scale * driftBoost) * 10_000) / 10_000,
      };
      if (config.camera3d.enabled) {
        const sweepYaw =
          seg.layout === "tilted-bleed"
            ? -14 + progress * 8
            : -11 + progress * 14;
        const sweepPitch = seg.layout === "tilted-bleed" ? 11 - progress * 5 : 8 - progress * 4;
        const sweepRoll = seg.layout === "tilted-bleed" ? -2.4 + progress * 1.4 : -1.5 + progress * 3;
        const rotateXDeg = Math.round(clamp(baseCamera3d.rotateXDeg * 0.45 + sweepPitch, -24, 24) * 100) / 100;
        const rotateYDeg = Math.round(clamp(baseCamera3d.rotateYDeg * 0.45 + sweepYaw, -24, 24) * 100) / 100;
        const rotateZDeg = Math.round(clamp(baseCamera3d.rotateZDeg * 0.45 + sweepRoll, -8, 8) * 100) / 100;
        camera3d = {
          ...baseCamera3d,
          enabled: true,
          rotateXDeg,
          rotateYDeg,
          rotateZDeg,
          sheenPos: Math.round(clamp(0.2 + progress * 0.65, 0, 1) * 1000) / 1000,
        };
      }
    }
    const spotlight = isRecording ? srcSpotlightFrames[srcFrameIdx]! : inactiveSpotlight;
    const cursor = isRecording
      ? cursorEngine.evaluateFrame(videoTimeMs!, dtMs)
      : {
          x: telemetry.capture.viewportWidth * 0.5,
          y: telemetry.capture.viewportHeight * 0.5,
          normX: 0.5,
          normY: 0.5,
          visible: false,
          scale: 1,
          tiltDeg: 0,
          clicking: false,
          ripples: [],
        };

    const keystrokeHud = evaluateKeystrokeHud(keystrokeSegments, videoTimeMs, config.keystrokes);
    const caption = evaluateCaptionForSegment(seg, tMs, config.captions);
    const transition = transitionFrames[frame]!;

    frames.push({
      frame,
      tMs,
      videoTimeMs,
      scene: sceneMeta,
      cursor,
      camera,
      camera3d,
      spotlight,
      transition,
      keystrokeHud,
      caption,
    });
  }

  return {
    fps,
    totalFrames,
    durationMs: totalDurationMs,
    viewportWidth: telemetry.capture.viewportWidth,
    viewportHeight: telemetry.capture.viewportHeight,
    segments,
    frames,
    zoomImpulses,
    transitionImpulses,
    titleImpulses,
    interactionImpulses,
  };
}
