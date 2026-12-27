import type { RenderConfig, RenderPreset, SceneLayout } from "../schema/index.js";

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

export interface CopyRect {
  x: number;
  y: number;
  width: number;
  height: number;
  align: "left" | "right" | "center";
}

export interface WindowLayout {
  canvasWidth: number;
  canvasHeight: number;
  layoutMode: SceneLayout;
  titlebarHeight: number;
  windowWidth: number;
  windowHeight: number;
  contentWidth: number;
  contentHeight: number;
  offsetX: number;
  offsetY: number;
  copyRect?: CopyRect;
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

function fitViewportInBox(
  availW: number,
  availH: number,
  viewportWidth: number,
  viewportHeight: number,
): { contentWidth: number; contentHeight: number } {
  const aspect = viewportWidth / Math.max(1, viewportHeight);
  let contentW = Math.max(160, availW);
  let contentH = contentW / aspect;

  if (contentH > availH) {
    contentH = Math.max(120, availH);
    contentW = contentH * aspect;
  }

  return {
    contentWidth: Math.round(contentW),
    contentHeight: Math.round(contentH),
  };
}

export function computeWindowLayout(params: {
  preset: RenderPreset;
  viewportWidth: number;
  viewportHeight: number;
  paddingRatio: number;
  windowFrame: RenderConfig["windowFrame"];
  hasCaptions: boolean;
  layout?: SceneLayout;
}): WindowLayout {
  const spec = RENDER_PRESETS[params.preset];
  const { width: canvasWidth, height: canvasHeight } = spec;
  const layoutMode: SceneLayout = params.layout ?? "center";

  if (layoutMode === "center" && params.windowFrame === "none" && params.paddingRatio === 0) {
    return {
      canvasWidth,
      canvasHeight,
      layoutMode,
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
  const effectivePadRatio = Math.max(0.045, params.paddingRatio);
  const padX = Math.round(canvasWidth * effectivePadRatio);
  const padTop = Math.round(canvasHeight * effectivePadRatio);
  const isPortrait = canvasHeight > canvasWidth;

  // Portrait canvases stack copy vertically like headline-top so the window never squashes
  const resolvedMode: SceneLayout =
    isPortrait && (layoutMode === "split-left" || layoutMode === "split-right")
      ? "headline-top"
      : layoutMode;

  if (resolvedMode === "split-left" || resolvedMode === "split-right") {
    const gapX = Math.round(canvasWidth * 0.036);
    const innerW = Math.max(400, canvasWidth - padX * 2 - gapX);
    const copyWidth = Math.round(innerW * 0.34);
    const availWinW = Math.max(240, innerW - copyWidth);
    const availWinH = Math.max(180, canvasHeight - padTop * 2 - titlebarHeight);

    const { contentWidth, contentHeight } = fitViewportInBox(
      availWinW,
      availWinH,
      params.viewportWidth,
      params.viewportHeight,
    );
    const windowWidth = contentWidth;
    const windowHeight = contentHeight + titlebarHeight;
    const offsetY = Math.round((canvasHeight - windowHeight) / 2);

    if (resolvedMode === "split-left") {
      const copyRect: CopyRect = {
        x: padX,
        y: offsetY,
        width: copyWidth,
        height: windowHeight,
        align: "left",
      };
      const remainingX = padX + copyWidth + gapX;
      const offsetX = remainingX + Math.round(Math.max(0, availWinW - windowWidth) / 2);
      return {
        canvasWidth,
        canvasHeight,
        layoutMode: resolvedMode,
        titlebarHeight,
        windowWidth,
        windowHeight,
        contentWidth,
        contentHeight,
        offsetX,
        offsetY,
        copyRect,
      };
    }

    // split-right: app on left, editorial copy on right
    const offsetX = padX + Math.round(Math.max(0, availWinW - windowWidth) / 2);
    const copyX = padX + availWinW + gapX;
    const copyRect: CopyRect = {
      x: copyX,
      y: offsetY,
      width: Math.max(180, canvasWidth - copyX - padX),
      height: windowHeight,
      align: "left",
    };
    return {
      canvasWidth,
      canvasHeight,
      layoutMode: resolvedMode,
      titlebarHeight,
      windowWidth,
      windowHeight,
      contentWidth,
      contentHeight,
      offsetX,
      offsetY,
      copyRect,
    };
  }

  if (resolvedMode === "headline-top") {
    const headerTop = Math.round(canvasHeight * (isPortrait ? 0.065 : 0.055));
    const headerHeight = Math.round(canvasHeight * (isPortrait ? 0.145 : 0.165));
    const copyRect: CopyRect = {
      x: padX,
      y: headerTop,
      width: canvasWidth - padX * 2,
      height: headerHeight,
      align: "center",
    };

    const windowTopStart = headerTop + headerHeight + Math.round(canvasHeight * 0.015);
    const padBottom = Math.round(canvasHeight * Math.max(0.04, params.paddingRatio * 0.8));
    const availW = Math.max(220, canvasWidth - padX * 2);
    const availH = Math.max(160, canvasHeight - windowTopStart - padBottom - titlebarHeight);

    const { contentWidth, contentHeight } = fitViewportInBox(
      availW,
      availH,
      params.viewportWidth,
      params.viewportHeight,
    );
    const windowWidth = contentWidth;
    const windowHeight = contentHeight + titlebarHeight;
    const offsetX = Math.round((canvasWidth - windowWidth) / 2);
    const offsetY =
      windowTopStart +
      Math.round(Math.max(0, canvasHeight - windowTopStart - padBottom - windowHeight) / 2);

    return {
      canvasWidth,
      canvasHeight,
      layoutMode: resolvedMode,
      titlebarHeight,
      windowWidth,
      windowHeight,
      contentWidth,
      contentHeight,
      offsetX,
      offsetY,
      copyRect,
    };
  }

  if (resolvedMode === "macro-card") {
    const headerTop = Math.round(canvasHeight * 0.048);
    const headerHeight = Math.round(canvasHeight * 0.145);
    const copyRect: CopyRect = {
      x: padX,
      y: headerTop,
      width: canvasWidth - padX * 2,
      height: headerHeight,
      align: "center",
    };

    const windowTopStart = headerTop + headerHeight + Math.round(canvasHeight * 0.02);
    const padBottom = Math.round(canvasHeight * 0.055);
    const availW = Math.round(canvasWidth * 0.8);
    const availH = Math.max(180, canvasHeight - windowTopStart - padBottom);
    const { contentWidth, contentHeight } = fitViewportInBox(
      availW,
      availH,
      params.viewportWidth,
      params.viewportHeight,
    );

    return {
      canvasWidth,
      canvasHeight,
      layoutMode: "macro-card",
      titlebarHeight: 0,
      windowWidth: contentWidth,
      windowHeight: contentHeight,
      contentWidth,
      contentHeight,
      offsetX: Math.round((canvasWidth - contentWidth) / 2),
      offsetY:
        windowTopStart +
        Math.round(Math.max(0, canvasHeight - windowTopStart - padBottom - contentHeight) / 2),
      copyRect,
    };
  }

  if (resolvedMode === "tilted-bleed") {
    const copyRect: CopyRect = {
      x: Math.round(canvasWidth * 0.055),
      y: Math.round(canvasHeight * 0.055),
      width: Math.round(canvasWidth * 0.56),
      height: Math.round(canvasHeight * 0.16),
      align: "left",
    };

    const availW = Math.round(canvasWidth * 0.94);
    const availH = Math.round(canvasHeight * 0.86);
    const { contentWidth, contentHeight } = fitViewportInBox(
      availW,
      availH,
      params.viewportWidth,
      params.viewportHeight,
    );
    const windowWidth = contentWidth;
    const windowHeight = contentHeight + titlebarHeight;

    return {
      canvasWidth,
      canvasHeight,
      layoutMode: "tilted-bleed",
      titlebarHeight,
      windowWidth,
      windowHeight,
      contentWidth,
      contentHeight,
      offsetX: Math.round(canvasWidth * 0.14),
      offsetY: Math.round(canvasHeight * 0.21),
      copyRect,
    };
  }

  // Default "center" layout
  const centerPadX = Math.round(canvasWidth * params.paddingRatio);
  const centerPadTop = Math.round(canvasHeight * params.paddingRatio);
  const padBottom = Math.round(
    canvasHeight * params.paddingRatio + (params.hasCaptions ? spec.captionZonePx * 0.65 : 0),
  );

  const availW = Math.max(200, canvasWidth - centerPadX * 2);
  const availH = Math.max(160, canvasHeight - centerPadTop - padBottom - titlebarHeight);

  const { contentWidth, contentHeight } = fitViewportInBox(
    availW,
    availH,
    params.viewportWidth,
    params.viewportHeight,
  );
  const windowWidth = contentWidth;
  const windowHeight = contentHeight + titlebarHeight;

  const offsetX = Math.round((canvasWidth - windowWidth) / 2);
  const verticalSpace = canvasHeight - (params.hasCaptions ? spec.captionZonePx * 0.5 : 0);
  const offsetY = Math.max(
    Math.round(centerPadTop * 0.6),
    Math.round((verticalSpace - windowHeight) / 2),
  );

  return {
    canvasWidth,
    canvasHeight,
    layoutMode: "center",
    titlebarHeight,
    windowWidth,
    windowHeight,
    contentWidth,
    contentHeight,
    offsetX,
    offsetY,
  };
}
