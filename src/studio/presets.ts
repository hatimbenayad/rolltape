import type { RenderConfig, RenderPreset } from "../schema/index.js";

export interface PresetSpec {
  preset: RenderPreset;
  width: number;
  height: number;
  fps: number;
  isGif: boolean;
  gifFps: number;
  gifWidth: number;
  captionZonePx: number;
}

export const RENDER_PRESETS: Record<RenderPreset, PresetSpec> = {
  "16:9": {
    preset: "16:9",
    width: 1920,
    height: 1080,
    fps: 60,
    isGif: false,
    gifFps: 20,
    gifWidth: 960,
    captionZonePx: 74,
  },
  "1:1": {
    preset: "1:1",
    width: 1080,
    height: 1080,
    fps: 60,
    isGif: false,
    gifFps: 20,
    gifWidth: 720,
    captionZonePx: 92,
  },
  "9:16": {
    preset: "9:16",
    width: 1080,
    height: 1920,
    fps: 60,
    isGif: false,
    gifFps: 20,
    gifWidth: 540,
    captionZonePx: 180,
  },
  gif: {
    preset: "gif",
    width: 960,
    height: 540,
    fps: 20,
    isGif: true,
    gifFps: 20,
    gifWidth: 960,
    captionZonePx: 46,
  },
};

export interface WindowLayout {
  canvasWidth: number;
  canvasHeight: number;
  titlebarHeight: number;
  windowWidth: number;
  windowHeight: number;
  contentWidth: number;
  contentHeight: number;
  offsetX: number;
  offsetY: number;
}

export function getTitlebarHeight(style: RenderConfig["windowFrame"], canvasWidth: number): number {
  if (
    style === "none" ||
    style === "minimal" ||
    style === "iphone-dark" ||
    style === "iphone-light"
  ) {
    return 0;
  }
  return canvasWidth <= 1080 ? 28 : 36;
}

export function computeWindowLayout(params: {
  preset: RenderPreset;
  viewportWidth: number;
  viewportHeight: number;
  paddingRatio: number;
  windowFrame: RenderConfig["windowFrame"];
  hasCaptions: boolean;
}): WindowLayout {
  const spec = RENDER_PRESETS[params.preset];
  const { width: canvasWidth, height: canvasHeight } = spec;

  if (params.windowFrame === "none" && params.paddingRatio === 0) {
    return {
      canvasWidth,
      canvasHeight,
      titlebarHeight: 0,
      windowWidth: canvasWidth,
      windowHeight: canvasHeight,
      contentWidth: canvasWidth,
      contentHeight: canvasHeight,
      offsetX: 0,
      offsetY: 0,
    };
  }

  const titlebarHeight = getTitlebarHeight(params.windowFrame, canvasWidth);
  const padX = Math.round(canvasWidth * params.paddingRatio);
  const padTop = Math.round(canvasHeight * params.paddingRatio);
  const padBottom = Math.round(
    canvasHeight * params.paddingRatio + (params.hasCaptions ? spec.captionZonePx * 0.65 : 0),
  );

  const availW = Math.max(200, canvasWidth - padX * 2);
  const availH = Math.max(160, canvasHeight - padTop - padBottom - titlebarHeight);

  const aspect = params.viewportWidth / Math.max(1, params.viewportHeight);
  let contentW = availW;
  let contentH = contentW / aspect;

  if (contentH > availH) {
    contentH = availH;
    contentW = contentH * aspect;
  }

  const contentWidth = Math.round(contentW);
  const contentHeight = Math.round(contentH);
  const windowWidth = contentWidth;
  const windowHeight = contentHeight + titlebarHeight;

  const offsetX = Math.round((canvasWidth - windowWidth) / 2);
  const verticalSpace = canvasHeight - (params.hasCaptions ? spec.captionZonePx * 0.5 : 0);
  const offsetY = Math.max(
    Math.round(padTop * 0.6),
    Math.round((verticalSpace - windowHeight) / 2),
  );

  return {
    canvasWidth,
    canvasHeight,
    titlebarHeight,
    windowWidth,
    windowHeight,
    contentWidth,
    contentHeight,
    offsetX,
    offsetY,
  };
}
