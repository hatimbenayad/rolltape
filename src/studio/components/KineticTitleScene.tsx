import type React from "react";
import { clamp } from "../../motion/bezier.js";
import type { SceneFrameMeta } from "../../motion/index.js";
import type { TitleAnimation } from "../../schema/index.js";
import type { ThemePalette } from "../themes.js";

export interface KineticWordState {
  opacity: number;
  blurPx: number;
  scale: number;
  translateYPx: number;
}

export function computeKineticWordState(
  wordIndex: number,
  totalWords: number,
  progress: number,
  animation: TitleAnimation,
): KineticWordState {
  const safeTotal = Math.max(1, totalWords);
  const staggerSpan = Math.min(0.32, (safeTotal - 1) * 0.08);
  const start = safeTotal > 1 ? (wordIndex / (safeTotal - 1)) * staggerSpan : 0;
  const duration = 0.28;
  const localT = clamp((progress - start) / duration, 0, 1);
  const easeOut = 1 - Math.pow(1 - localT, 3);

  // Subtle exit soften on the final 10% of the scene
  const exitFactor = progress > 0.9 ? clamp((1 - progress) / 0.1, 0, 1) : 1;

  if (animation === "pop") {
    const overshoot = localT < 1 ? Math.sin(localT * Math.PI) * 0.06 : 0;
    return {
      opacity: Math.round(easeOut * exitFactor * 1000) / 1000,
      blurPx: 0,
      scale: Math.round((0.82 + 0.18 * easeOut + overshoot) * 1000) / 1000,
      translateYPx: Math.round((1 - easeOut) * 18 * 100) / 100,
    };
  }

  // Default "blur-reveal"
  return {
    opacity: Math.round(easeOut * exitFactor * 1000) / 1000,
    blurPx: Math.round((1 - easeOut) * 16 * 100) / 100,
    scale: Math.round((0.93 + 0.07 * easeOut) * 1000) / 1000,
    translateYPx: Math.round((1 - easeOut) * 14 * 100) / 100,
  };
}

export function computeCaretText(
  headline: string,
  progress: number,
  frame: number,
  fps: number,
): { visibleText: string; showCaret: boolean } {
  const typeProgress = clamp((progress - 0.05) / 0.55, 0, 1);
  const chars = Math.round(headline.length * typeProgress);
  const blinkCycle = Math.floor((frame / Math.max(1, fps)) * 2.2) % 2 === 0;
  return {
    visibleText: headline.slice(0, chars),
    showCaret: typeProgress < 1 || blinkCycle,
  };
}

function isAccentToken(word: string, accentWord?: string): boolean {
  if (!accentWord) return false;
  const cleanWord = word.replace(/[^a-zA-Z0-9.-]/g, "").toLowerCase();
  const cleanAccent = accentWord.replace(/[^a-zA-Z0-9.-]/g, "").toLowerCase();
  return cleanWord.length > 0 && cleanAccent.length > 0 && cleanAccent.includes(cleanWord);
}

export interface KineticTitleSceneProps {
  scene: SceneFrameMeta;
  theme: ThemePalette;
  canvasWidth: number;
  frame: number;
  fps: number;
}

export const KineticTitleScene: React.FC<KineticTitleSceneProps> = ({
  scene,
  theme,
  canvasWidth,
  frame,
  fps,
}) => {
  const headline = scene.headline ?? scene.title;
  const animation: TitleAnimation =
    scene.titleAnimation ?? (scene.kind === "title" ? "caret-type" : "blur-reveal");
  const isCompact = canvasWidth <= 1080;
  const fontSize = isCompact ? 58 : 88;
  const subtitleSize = isCompact ? 20 : 28;

  const subProgress = clamp((scene.progress - 0.34) / 0.24, 0, 1);
  const subEase = 1 - Math.pow(1 - subProgress, 3);
  const ctaProgress = clamp((scene.progress - 0.48) / 0.22, 0, 1);
  const ctaEase = 1 - Math.pow(1 - ctaProgress, 3);
  const exitOpacity = scene.progress > 0.9 ? clamp((1 - scene.progress) / 0.1, 0, 1) : 1;

  const renderHeadline = () => {
    if (animation === "caret-type") {
      const { visibleText, showCaret } = computeCaretText(headline, scene.progress, frame, fps);
      const tokens = visibleText.split(/(\s+)/);
      return (
        <div
          style={{
            fontSize,
            fontWeight: 750,
            letterSpacing: "-0.035em",
            lineHeight: 1.08,
            textAlign: "center",
            opacity: exitOpacity,
            fontFamily:
              "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', sans-serif",
            maxWidth: "84%",
          }}
        >
          {tokens.map((tok, i) => {
            const accented = isAccentToken(tok, scene.accentWord);
            return (
              <span
                key={i}
                style={
                  accented
                    ? {
                        background: theme.accentGradient,
                        WebkitBackgroundClip: "text",
                        WebkitTextFillColor: "transparent",
                        color: theme.accentColor,
                      }
                    : { color: theme.textPrimary }
                }
              >
                {tok}
              </span>
            );
          })}
          <span
            style={{
              display: "inline-block",
              width: Math.max(4, Math.round(fontSize * 0.065)),
              height: Math.round(fontSize * 0.88),
              marginLeft: 6,
              verticalAlign: "-0.08em",
              borderRadius: 4,
              backgroundColor: theme.accentColor,
              opacity: showCaret ? 1 : 0,
            }}
          />
        </div>
      );
    }

    const words = headline.split(/\s+/).filter(Boolean);
    return (
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          columnGap: Math.round(fontSize * 0.24),
          rowGap: Math.round(fontSize * 0.1),
          fontSize,
          fontWeight: 750,
          letterSpacing: "-0.035em",
          lineHeight: 1.08,
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', sans-serif",
          maxWidth: "84%",
        }}
      >
        {words.map((word, idx) => {
          const st = computeKineticWordState(idx, words.length, scene.progress, animation);
          const accented = isAccentToken(word, scene.accentWord);
          return (
            <span
              key={`${idx}-${word}`}
              style={{
                display: "inline-block",
                opacity: st.opacity,
                filter: st.blurPx > 0.1 ? `blur(${st.blurPx}px)` : undefined,
                transform: `translateY(${st.translateYPx}px) scale(${st.scale})`,
                ...(accented
                  ? {
                      background: theme.accentGradient,
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                      color: theme.accentColor,
                    }
                  : { color: theme.textPrimary }),
              }}
            >
              {word}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: isCompact ? 22 : 30,
        padding: isCompact ? 42 : 72,
        boxSizing: "border-box",
      }}
    >
      {renderHeadline()}

      {scene.subtitle ? (
        <div
          style={{
            fontSize: subtitleSize,
            fontWeight: 500,
            color: theme.textMuted,
            textAlign: "center",
            maxWidth: "68%",
            lineHeight: 1.4,
            letterSpacing: "-0.01em",
            opacity: subEase * exitOpacity,
            transform: `translateY(${(1 - subEase) * 14}px)`,
            fontFamily:
              "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
          }}
        >
          {scene.subtitle}
        </div>
      ) : null}

      {scene.kind === "outro" && scene.ctaLabel ? (
        <div
          style={{
            marginTop: 8,
            padding: isCompact ? "12px 28px" : "16px 38px",
            borderRadius: 999,
            background: theme.accentGradient,
            color: "#ffffff",
            fontSize: isCompact ? 20 : 25,
            fontWeight: 650,
            letterSpacing: "-0.01em",
            boxShadow: `0 18px 44px ${theme.glowCss}, 0 6px 18px rgba(0,0,0,0.22)`,
            opacity: ctaEase * exitOpacity,
            transform: `translateY(${(1 - ctaEase) * 16}px) scale(${0.94 + 0.06 * ctaEase})`,
            fontFamily:
              "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
          }}
        >
          {scene.ctaLabel}
        </div>
      ) : null}
    </div>
  );
};
