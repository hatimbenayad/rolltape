import {
  SCHEMA_VERSION,
  parseTelemetry,
} from "../schema/index.js";
import type {
  ModifierKey,
  RollTapeTelemetry,
  TelemetryEvent,
  TelemetrySceneMarker,
  Viewport,
} from "../schema/index.js";

const MODIFIER_SYMBOLS: Record<ModifierKey, string> = {
  Meta: "⌘",
  Control: "Ctrl",
  Alt: "⌥",
  Shift: "⇧",
};

const SPECIAL_KEY_LABELS: Record<string, string> = {
  Enter: "↵",
  Escape: "Esc",
  Backspace: "⌫",
  Tab: "⇥",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  " ": "Space",
};

export function formatKeyDisplay(key: string, modifiers: readonly ModifierKey[] = []): string {
  const keyLabel = SPECIAL_KEY_LABELS[key] ?? (key.length === 1 ? key.toUpperCase() : key);
  if (modifiers.length === 0) {
    return keyLabel;
  }
  const modPrefix = modifiers.map((m) => MODIFIER_SYMBOLS[m]).join(" ");
  return `${modPrefix} ${keyLabel}`;
}

export function computeEvenVideoSize(
  viewport: Viewport,
  maxVideoWidth = 1920,
): { width: number; height: number } {
  // Playwright recordVideo.size must never exceed viewport dimensions; otherwise
  // Chromium pads the right/bottom edges with #808080 bars instead of upscaling,
  // breaking 1:1 coordinate lock between telemetry and the video frame.
  const targetWidth = Math.min(viewport.width, maxVideoWidth);
  const scale = targetWidth / viewport.width;
  const rawHeight = Math.round(viewport.height * scale);

  const evenWidth = Math.max(2, targetWidth - (targetWidth % 2));
  const evenHeight = Math.max(2, rawHeight - (rawHeight % 2));

  return { width: evenWidth, height: evenHeight };
}

export class TelemetryCollector {
  private readonly url: string;
  private readonly viewport: Viewport;
  private readonly fps: number;
  private readonly rawVideoFile: string;
  private readonly recordingStartEpochMs: number;
  private readonly events: TelemetryEvent[] = [];
  private readonly scenes: TelemetrySceneMarker[] = [];
  private lastTms = 0;

  constructor(params: {
    url: string;
    viewport: Viewport;
    fps: number;
    rawVideoFile: string;
    recordingStartEpochMs: number;
  }) {
    this.url = params.url;
    this.viewport = params.viewport;
    this.fps = params.fps;
    this.rawVideoFile = params.rawVideoFile;
    this.recordingStartEpochMs = params.recordingStartEpochMs;
  }

  public clampTimestamp(rawTms: number): number {
    const safe = Math.max(0, Math.round(rawTms));
    if (safe < this.lastTms) {
      return this.lastTms;
    }
    this.lastTms = safe;
    return safe;
  }

  public pushEvent(event: TelemetryEvent): void {
    const clampedTms = this.clampTimestamp(event.tMs);
    this.events.push({ ...event, tMs: clampedTms });
  }

  public beginScene(scene: {
    id: string;
    kind?: TelemetrySceneMarker["kind"];
    layout?: TelemetrySceneMarker["layout"];
    transition?: TelemetrySceneMarker["transition"];
    title: string;
    headline?: string;
    accentWord?: string;
    subtitle?: string;
    ctaLabel?: string;
    titleAnimation?: TelemetrySceneMarker["titleAnimation"];
    durationMs?: number;
    caption?: string;
    narration?: string;
    overlays?: TelemetrySceneMarker["overlays"];
    stat?: TelemetrySceneMarker["stat"];
    toggleHero?: TelemetrySceneMarker["toggleHero"];
    startMs: number;
  }): TelemetrySceneMarker {
    const startMs = this.clampTimestamp(scene.startMs);
    const marker: TelemetrySceneMarker = {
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
      startMs,
      endMs: startMs,
    };
    this.scenes.push(marker);
    this.pushEvent({ type: "scene", tMs: startMs, sceneId: scene.id });
    return marker;
  }

  public endScene(sceneId: string, endMsRaw: number): void {
    const endMs = this.clampTimestamp(endMsRaw);
    const marker = this.scenes.find((s) => s.id === sceneId);
    if (marker) {
      marker.endMs = Math.max(marker.startMs, endMs);
    }
  }

  public finalize(durationMs: number): RollTapeTelemetry {
    const finalDurationMs = Math.max(100, Math.round(Math.max(durationMs, this.lastTms)));
    return parseTelemetry({
      version: SCHEMA_VERSION,
      capture: {
        url: this.url,
        viewportWidth: this.viewport.width,
        viewportHeight: this.viewport.height,
        deviceScaleFactor: this.viewport.deviceScaleFactor,
        fps: this.fps,
        durationMs: finalDurationMs,
        rawVideoFile: this.rawVideoFile,
        recordingStartEpochMs: this.recordingStartEpochMs,
      },
      scenes: this.scenes,
      events: this.events,
    });
  }
}
