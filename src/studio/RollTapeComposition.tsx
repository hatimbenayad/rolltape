import type React from "react";
import { AbsoluteFill, Audio, OffthreadVideo, useCurrentFrame } from "remotion";
import { AnimatedBackdrop } from "./components/AnimatedBackdrop.js";
import { BrandWatermark } from "./components/BrandWatermark.js";
import { CaptionBar } from "./components/CaptionBar.js";
import { FocusSpotlight } from "./components/FocusSpotlight.js";
import { KeystrokeHud } from "./components/KeystrokeHud.js";
import { KineticTitleScene } from "./components/KineticTitleScene.js";
import { SyntheticCursor } from "./components/SyntheticCursor.js";
import { WindowFrame } from "./components/WindowFrame.js";
import { computeWindowLayout } from "./presets.js";
import { getThemePalette } from "./themes.js";
import type { RollTapeCompositionProps } from "./types.js";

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

  const hasAnyCaption =
    config.captions && telemetry.scenes.some((scene) => Boolean(scene.caption));

  const layout = computeWindowLayout({
    preset: config.preset,
    viewportWidth: telemetry.capture.viewportWidth,
    viewportHeight: telemetry.capture.viewportHeight,
    paddingRatio: config.paddingRatio,
    windowFrame: config.windowFrame,
    hasCaptions: hasAnyCaption,
  });

  const { camera, camera3d, spotlight, cursor, keystrokeHud, caption, scene } = motion;
  const isInterstitial = scene.kind === "title" || scene.kind === "outro";

  return (
    <AbsoluteFill
      style={{
        position: "relative",
        overflow: "hidden",
      }}
    >
      <AnimatedBackdrop theme={theme} frame={safeFrameIndex} fps={timeline.fps} />
      {audioUrl ? <Audio src={audioUrl} /> : null}

      {isInterstitial ? (
        <KineticTitleScene
          scene={scene}
          theme={theme}
          canvasWidth={layout.canvasWidth}
          frame={safeFrameIndex}
          fps={timeline.fps}
        />
      ) : (
        <>
          <div
            style={{
              position: "absolute",
              left: layout.offsetX,
              top: layout.offsetY,
              width: layout.windowWidth,
              height: layout.windowHeight,
            }}
          >
            <WindowFrame
              style={config.windowFrame}
              width={layout.windowWidth}
              height={layout.windowHeight}
              titlebarHeight={layout.titlebarHeight}
              borderRadiusPx={config.borderRadiusPx}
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
                <OffthreadVideo
                  src={videoUrl}
                  muted
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />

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

          <CaptionBar
            caption={caption}
            theme={theme}
            canvasWidth={layout.canvasWidth}
          />
        </>
      )}

      <BrandWatermark
        brand={config.brand}
        theme={theme}
        canvasWidth={layout.canvasWidth}
      />
    </AbsoluteFill>
  );
};
