import type React from "react";
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, useCurrentFrame } from "remotion";
import type { TransitionFrameState } from "../motion/index.js";
import { AnimatedBackdrop } from "./components/AnimatedBackdrop.js";
import { BrandWatermark } from "./components/BrandWatermark.js";
import { CaptionBar } from "./components/CaptionBar.js";
import { FloatingOverlays } from "./components/FloatingOverlays.js";
import { FocusSpotlight } from "./components/FocusSpotlight.js";
import { InteractiveHeroScene } from "./components/InteractiveHeroScene.js";
import { KeystrokeHud } from "./components/KeystrokeHud.js";
import { KineticTitleScene } from "./components/KineticTitleScene.js";
import { SceneCopyOverlay } from "./components/SceneCopyOverlay.js";
import { StatCountScene } from "./components/StatCountScene.js";
import { SyntheticCursor } from "./components/SyntheticCursor.js";
import { WindowFrame } from "./components/WindowFrame.js";
import { computeWindowLayout } from "./presets.js";
import { getThemePalette } from "./themes.js";
import type { RollTapeCompositionProps } from "./types.js";

export function buildTransitionStageStyle(
  transition: TransitionFrameState,
): React.CSSProperties {
  if (!transition.active) {
    return {};
  }

  const transforms: string[] = [];
  if (transition.offsetXRatio !== 0 || transition.offsetYRatio !== 0) {
    const tx = Math.round(transition.offsetXRatio * 10000) / 100;
    const ty = Math.round(transition.offsetYRatio * 10000) / 100;
    transforms.push(`translate3d(${tx}%, ${ty}%, 0)`);
  }
  if (transition.scale !== 1) {
    transforms.push(`scale(${transition.scale})`);
  }

  return {
    transform: transforms.length > 0 ? transforms.join(" ") : undefined,
    filter: transition.blurPx > 0.1 ? `blur(${transition.blurPx}px)` : undefined,
    opacity: transition.opacity,
    willChange: "transform, filter, opacity",
  };
}

export const RollTapeComposition: React.FC<RollTapeCompositionProps> = ({
  videoUrl,
  audioUrl,
  telemetry,
  config,
  timeline,
  windowUrlDisplay,
}) => {
  const frameIndex = useCurrentFrame();
  const safeFrameIndex = Math.max(0, Math.min(frameIndex, timeline.frames.length - 1));
  const motion = timeline.frames[safeFrameIndex]!;
  const theme = getThemePalette(config.theme);

  const { camera, camera3d, spotlight, transition, cursor, keystrokeHud, caption, scene } = motion;
  const isTitleOrOutro = scene.kind === "title" || scene.kind === "outro";
  const isStat = scene.kind === "stat";
  const isInteractiveHero = scene.kind === "toggle-hero" || scene.kind === "cta-click";
  const isInterstitial = isTitleOrOutro || isStat || isInteractiveHero;
  const effectiveWindowFrame =
    scene.layout === "macro-card" ? "minimal" : config.windowFrame;

  const hasAnyCaption =
    config.captions &&
    scene.layout === "center" &&
    telemetry.scenes.some((s) => Boolean(s.caption));

  const layout = computeWindowLayout({
    preset: config.preset,
    viewportWidth: telemetry.capture.viewportWidth,
    viewportHeight: telemetry.capture.viewportHeight,
    paddingRatio: config.paddingRatio,
    windowFrame: config.windowFrame,
    hasCaptions: hasAnyCaption,
    layout: scene.layout,
  });

  const stageTransitionStyle = buildTransitionStageStyle(transition);

  // Compute exact non-overlapping recording sequences so <OffthreadVideo> stays frame-locked
  // even when interstitial title/outro scenes precede or split recording segments.
  const recordingSequences = timeline.segments
    .map((seg, idx) => {
      if (seg.kind !== "recording" || seg.videoStartMs === null) {
        return null;
      }
      const nextStart =
        idx + 1 < timeline.segments.length
          ? timeline.segments[idx + 1]!.outStartFrame
          : timeline.totalFrames;
      const durationInFrames = Math.max(1, nextStart - seg.outStartFrame);
      const startFrom = Math.max(0, Math.round((seg.videoStartMs / 1000) * timeline.fps));
      const rawVideoSpanMs =
        seg.videoEndMs !== null ? Math.max(1, seg.videoEndMs - seg.videoStartMs) : 1;
      const outSpanMs = Math.max(1, seg.outEndMs - seg.outStartMs);
      const playbackRate =
        outSpanMs > rawVideoSpanMs + 25
          ? Math.max(0.25, Math.min(1, rawVideoSpanMs / outSpanMs))
          : 1;
      return {
        id: seg.id,
        from: seg.outStartFrame,
        durationInFrames,
        startFrom,
        playbackRate,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <AbsoluteFill
      style={{
        position: "relative",
        overflow: "hidden",
      }}
    >
      <AnimatedBackdrop theme={theme} frame={safeFrameIndex} fps={timeline.fps} />
      {audioUrl ? <Audio src={audioUrl} /> : null}

      <AbsoluteFill style={stageTransitionStyle}>
        {isStat ? (
          <StatCountScene scene={scene} theme={theme} canvasWidth={layout.canvasWidth} />
        ) : isInteractiveHero ? (
          <InteractiveHeroScene scene={scene} theme={theme} canvasWidth={layout.canvasWidth} />
        ) : isInterstitial ? (
          <KineticTitleScene
            scene={scene}
            theme={theme}
            canvasWidth={layout.canvasWidth}
            frame={safeFrameIndex}
            fps={timeline.fps}
          />
        ) : (
          <>
            <SceneCopyOverlay
              scene={scene}
              copyRect={layout.copyRect}
              theme={theme}
              canvasWidth={layout.canvasWidth}
            />

            <div
              style={{
                position: "absolute",
                left: layout.offsetX,
                top: layout.offsetY,
                width: layout.windowWidth,
                height: layout.windowHeight,
                zIndex: 20,
              }}
            >
              <WindowFrame
                style={effectiveWindowFrame}
                width={layout.windowWidth}
                height={layout.windowHeight}
                titlebarHeight={layout.titlebarHeight}
                borderRadiusPx={scene.layout === "macro-card" ? Math.max(22, config.borderRadiusPx) : config.borderRadiusPx}
                urlDisplay={windowUrlDisplay}
                glowColor={theme.glowCss}
                camera3d={camera3d}
                sheen={config.camera3d.sheen}
              >
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    transformOrigin: "50% 50%",
                    transform: `translate(${camera.translateXRatio * 100}%, ${camera.translateYRatio * 100}%) scale(${camera.scale})`,
                    willChange: "transform",
                  }}
                >
                  {recordingSequences.map((seq) => (
                    <Sequence
                      key={seq.id}
                      from={seq.from}
                      durationInFrames={seq.durationInFrames}
                      layout="none"
                    >
                      <OffthreadVideo
                        src={videoUrl}
                        startFrom={seq.startFrom}
                        playbackRate={seq.playbackRate}
                        muted
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                    </Sequence>
                  ))}

                  <FocusSpotlight
                    spotlight={spotlight}
                    width={layout.contentWidth}
                    height={layout.contentHeight}
                    accentColor={theme.accentColor}
                  />

                  <SyntheticCursor
                    cursor={cursor}
                    cameraScale={camera.scale}
                    sizePx={config.cursor.sizePx}
                    rippleColor={theme.rippleColor}
                  />
                </div>

                <KeystrokeHud
                  hud={keystrokeHud}
                  theme={theme}
                  compact={layout.canvasWidth <= 1080}
                />
              </WindowFrame>
            </div>

            {layout.layoutMode === "center" ? (
              <CaptionBar
                caption={caption}
                theme={theme}
                canvasWidth={layout.canvasWidth}
              />
            ) : null}
          </>
        )}

        <FloatingOverlays
          overlays={scene.overlays}
          elapsedMs={scene.elapsedMs}
          sceneProgress={scene.progress}
          frame={safeFrameIndex}
          fps={timeline.fps}
          theme={theme}
          canvasWidth={layout.canvasWidth}
        />
      </AbsoluteFill>

      <BrandWatermark
        brand={config.brand}
        theme={theme}
        canvasWidth={layout.canvasWidth}
      />
    </AbsoluteFill>
  );
};
