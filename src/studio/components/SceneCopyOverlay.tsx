import type React from "react";
import { clamp } from "../../motion/bezier.js";
import type { SceneFrameMeta } from "../../motion/index.js";
import type { CopyRect } from "../presets.js";
import type { ThemePalette } from "../themes.js";

function isAccentWord(word: string, accentWord?: string): boolean {
  if (!accentWord) return false;
  const cleanWord = word.replace(/[^a-zA-Z0-9.-]/g, "").toLowerCase();
  const cleanAccent = accentWord.replace(/[^a-zA-Z0-9.-]/g, "").toLowerCase();
  return cleanWord.length > 0 && cleanAccent.length > 0 && cleanAccent.includes(cleanWord);
}

export interface SceneCopyOverlayProps {
  scene: SceneFrameMeta;
  copyRect?: CopyRect;
  theme: ThemePalette;
  canvasWidth: number;
}

export const SceneCopyOverlay: React.FC<SceneCopyOverlayProps> = ({
  scene,
  copyRect,
  theme,
  canvasWidth,
}) => {
  if (!copyRect) {
    return null;
  }

  const headline = scene.headline ?? scene.title;
  if (!headline) {
    return null;
  }

  const isHeader = copyRect.align === "center";
  const isCompact = canvasWidth <= 1080;
  const headlineSize = isHeader
    ? isCompact
      ? 40
      : 54
    : isCompact
      ? 36
      : 52;
  const subtitleSize = isHeader ? (isCompact ? 17 : 21) : isCompact ? 17 : 22;

  const introT = clamp(scene.progress / 0.16, 0, 1);
  const introEase = 1 - Math.pow(1 - introT, 3);
  const subT = clamp((scene.progress - 0.06) / 0.18, 0, 1);
  const subEase = 1 - Math.pow(1 - subT, 3);
  const words = headline.split(/\s+/).filter(Boolean);

  const primaryInk = theme.isLight ? "#0f172a" : "#f8fafc";
  const secondaryInk = theme.isLight ? "rgba(15, 23, 42, 0.66)" : "rgba(226, 232, 240, 0.74)";

  return (
    <div
      style={{
        position: "absolute",
        left: copyRect.x,
        top: copyRect.y,
        width: copyRect.width,
        height: copyRect.height,
        display: "flex",
        flexDirection: "column",
        justifyContent: isHeader ? "flex-end" : "center",
        alignItems: isHeader ? "center" : "flex-start",
        textAlign: copyRect.align,
        gap: isHeader ? 8 : 16,
        pointerEvents: "none",
        zIndex: 10,
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', sans-serif",
      }}
    >
      <div
        style={{
          fontSize: headlineSize,
          fontWeight: 750,
          letterSpacing: "-0.032em",
          lineHeight: 1.08,
          opacity: introEase,
          transform: `translateY(${Math.round((1 - introEase) * 16 * 100) / 100}px)`,
          filter: introEase < 0.99 ? `blur(${Math.round((1 - introEase) * 10 * 100) / 100}px)` : undefined,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: isHeader ? "center" : "flex-start",
          columnGap: isCompact ? 9 : 13,
          rowGap: 4,
          maxWidth: isHeader ? "86%" : "100%",
        }}
      >
        {words.map((word, idx) => {
          const accented = isAccentWord(word, scene.accentWord);
          return (
            <span
              key={`${word}-${idx}`}
              style={
                accented
                  ? {
                      backgroundImage: theme.accentGradient,
                      WebkitBackgroundClip: "text",
                      color: "transparent",
                    }
                  : { color: primaryInk }
              }
            >
              {word}
            </span>
          );
        })}
      </div>

      {scene.subtitle ? (
        <div
          style={{
            fontSize: subtitleSize,
            fontWeight: 480,
            lineHeight: 1.38,
            color: secondaryInk,
            opacity: subEase,
            transform: `translateY(${Math.round((1 - subEase) * 10 * 100) / 100}px)`,
            maxWidth: isHeader ? "72%" : "94%",
          }}
        >
          {scene.subtitle}
        </div>
      ) : null}
    </div>
  );
};
