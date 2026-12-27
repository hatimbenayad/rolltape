import type React from "react";
import { clamp } from "../../motion/bezier.js";
import type { SceneFrameMeta } from "../../motion/index.js";
import type { ThemePalette } from "../themes.js";

export interface InteractiveCursorState {
  offsetXPx: number;
  offsetYPx: number;
  opacity: number;
  cursorScale: number;
  controlScale: number;
  activated: boolean;
  sparkleProgress: number;
}

export function computeInteractiveCursorState(progress: number): InteractiveCursorState {
  // 0.12 -> 0.48: swoop cursor in from bottom-right onto the interactive pill/toggle
  const approachT = clamp((progress - 0.12) / 0.36, 0, 1);
  const approachEase = 1 - Math.pow(1 - approachT, 3);

  // 0.48 -> 0.56: press click depression
  const pressing = progress >= 0.48 && progress < 0.57;
  const activated = progress >= 0.52;

  // 0.52 -> 0.86: sparkle & ripple burst
  const sparkleProgress = clamp((progress - 0.52) / 0.34, 0, 1);

  // 0.76 -> 0.94: cursor eases gently down-right
  const retreatT = clamp((progress - 0.76) / 0.18, 0, 1);
  const retreatEase = retreatT * retreatT;

  const offsetXPx = Math.round(((1 - approachEase) * 230 + retreatEase * 90) * 100) / 100;
  const offsetYPx = Math.round(((1 - approachEase) * 170 + retreatEase * 70) * 100) / 100;
  const opacity = clamp((progress - 0.1) / 0.1, 0, 1) * (1 - retreatEase * 0.7);
  const cursorScale = pressing ? 0.84 : 1;

  let controlScale = 1;
  if (pressing) {
    controlScale = 0.93;
  } else if (activated && progress < 0.72) {
    const bounceT = clamp((progress - 0.57) / 0.15, 0, 1);
    controlScale = 1 + Math.sin(bounceT * Math.PI) * 0.06;
  }

  return {
    offsetXPx,
    offsetYPx,
    opacity: Math.round(opacity * 1000) / 1000,
    cursorScale,
    controlScale: Math.round(controlScale * 1000) / 1000,
    activated,
    sparkleProgress: Math.round(sparkleProgress * 1000) / 1000,
  };
}

function isAccentWord(word: string, accentWord?: string): boolean {
  if (!accentWord) return false;
  const cleanWord = word.replace(/[^a-zA-Z0-9.-]/g, "").toLowerCase();
  const cleanAccent = accentWord.replace(/[^a-zA-Z0-9.-]/g, "").toLowerCase();
  return cleanWord.length > 0 && cleanAccent.length > 0 && cleanAccent.includes(cleanWord);
}

export interface InteractiveHeroSceneProps {
  scene: SceneFrameMeta;
  theme: ThemePalette;
  canvasWidth: number;
}

export const InteractiveHeroScene: React.FC<InteractiveHeroSceneProps> = ({
  scene,
  theme,
  canvasWidth,
}) => {
  const isToggle = scene.kind === "toggle-hero";
  const compact = canvasWidth <= 1080;
  const headline = scene.headline ?? scene.title;
  const words = headline.split(/\s+/).filter(Boolean);
  const introT = clamp(scene.progress / 0.22, 0, 1);
  const introEase = 1 - Math.pow(1 - introT, 3);
  const exitOpacity = scene.progress > 0.9 ? clamp((1 - scene.progress) / 0.1, 0, 1) : 1;
  const cur = computeInteractiveCursorState(scene.progress);

  const primaryInk = theme.isLight ? "#0f172a" : "#f8fafc";
  const secondaryInk = theme.isLight ? "rgba(15, 23, 42, 0.65)" : "rgba(226, 232, 240, 0.74)";
  const surfaceBg = theme.isLight ? "rgba(255, 255, 255, 0.94)" : "rgba(15, 23, 42, 0.86)";
  const surfaceBorder = theme.isLight ? "rgba(15, 23, 42, 0.1)" : "rgba(255, 255, 255, 0.16)";

  const toggleOn = scene.toggleHero?.initialOn ? !cur.activated : cur.activated;
  const toggleLabel = scene.toggleHero?.label ?? scene.title;
  const ctaLabel = scene.ctaLabel ?? scene.title;

  const sparkleRays = [0, 60, 120, 180, 240, 300];

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: compact ? 28 : 42,
        opacity: exitOpacity,
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', sans-serif",
      }}
    >
      {/* Bold Apple-style kinetic headline */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          columnGap: compact ? 12 : 18,
          rowGap: 6,
          maxWidth: "82%",
          fontSize: compact ? 54 : 82,
          fontWeight: 780,
          letterSpacing: "-0.036em",
          lineHeight: 1.06,
          opacity: introEase,
          transform: `translateY(${(1 - introEase) * 20}px)`,
        }}
      >
        {words.map((word, idx) => (
          <span
            key={`${word}-${idx}`}
            style={
              isAccentWord(word, scene.accentWord)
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
        ))}
      </div>

      {/* Interactive tilted pill CTA OR tactile toggle card */}
      <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
        {isToggle ? (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: compact ? 20 : 28,
              padding: compact ? "16px 26px" : "22px 36px",
              borderRadius: 999,
              backgroundColor: surfaceBg,
              border: `1.5px solid ${toggleOn ? theme.accentColor : surfaceBorder}`,
              boxShadow: toggleOn
                ? `0 24px 64px ${theme.glowCss}, 0 8px 24px rgba(15, 23, 42, 0.14)`
                : "0 20px 52px rgba(15, 23, 42, 0.12)",
              transform: `scale(${cur.controlScale})`,
              backdropFilter: "blur(16px)",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <span
                style={{
                  fontSize: compact ? 22 : 30,
                  fontWeight: 700,
                  color: primaryInk,
                  letterSpacing: "-0.02em",
                }}
              >
                {toggleLabel}
              </span>
              {scene.toggleHero?.sublabel ? (
                <span style={{ fontSize: compact ? 13 : 16, color: secondaryInk, fontWeight: 500 }}>
                  {scene.toggleHero.sublabel}
                </span>
              ) : null}
            </div>

            <div
              style={{
                width: compact ? 74 : 96,
                height: compact ? 42 : 54,
                borderRadius: 999,
                background: toggleOn ? theme.accentGradient : "rgba(148, 163, 184, 0.35)",
                padding: 5,
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                boxShadow: toggleOn ? `0 0 28px ${theme.glowCss}` : "inset 0 2px 6px rgba(0,0,0,0.12)",
              }}
            >
              <div
                style={{
                  width: compact ? 32 : 44,
                  height: compact ? 32 : 44,
                  borderRadius: "50%",
                  backgroundColor: "#ffffff",
                  boxShadow: "0 4px 12px rgba(0, 0, 0, 0.22)",
                  transform: `translateX(${toggleOn ? (compact ? 32 : 42) : 0}px)`,
                }}
              />
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: compact ? "16px 34px" : "22px 48px",
              borderRadius: 999,
              background: theme.accentGradient,
              color: "#ffffff",
              fontSize: compact ? 24 : 34,
              fontWeight: 750,
              letterSpacing: "-0.02em",
              transform: `rotate(-3.5deg) scale(${cur.controlScale})`,
              boxShadow: cur.activated
                ? `0 26px 68px ${theme.glowCss}, 0 0 0 6px rgba(255,255,255,0.28)`
                : `0 22px 54px ${theme.glowCss}, inset 0 1px 0 rgba(255,255,255,0.34)`,
              whiteSpace: "nowrap",
            }}
          >
            {ctaLabel}
          </div>
        )}

        {/* Expanding click ripple + sparkle burst */}
        {cur.sparkleProgress > 0 && cur.sparkleProgress < 1 ? (
          <div
            style={{
              position: "absolute",
              left: isToggle ? "82%" : "55%",
              top: "52%",
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                position: "absolute",
                width: 24 + cur.sparkleProgress * 110,
                height: 24 + cur.sparkleProgress * 110,
                borderRadius: "50%",
                border: `3px solid ${theme.accentColor}`,
                opacity: 1 - cur.sparkleProgress,
                transform: "translate(-50%, -50%)",
              }}
            />
            {sparkleRays.map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const dist = 16 + cur.sparkleProgress * 66;
              return (
                <div
                  key={deg}
                  style={{
                    position: "absolute",
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    backgroundColor: theme.accentColor,
                    opacity: 1 - cur.sparkleProgress,
                    transform: `translate(-50%, -50%) translate(${Math.cos(rad) * dist}px, ${Math.sin(rad) * dist}px) scale(${1 - cur.sparkleProgress * 0.6})`,
                  }}
                />
              );
            })}
          </div>
        ) : null}

        {/* Swooping glossy pointer cursor */}
        <svg
          width={compact ? 42 : 54}
          height={compact ? 42 : 54}
          viewBox="0 0 32 32"
          style={{
            position: "absolute",
            left: isToggle ? "82%" : "56%",
            top: "56%",
            opacity: cur.opacity,
            transform: `translate3d(${cur.offsetXPx}px, ${cur.offsetYPx}px, 0) scale(${cur.cursorScale})`,
            filter: "drop-shadow(0 8px 18px rgba(15, 23, 42, 0.32))",
            pointerEvents: "none",
            zIndex: 30,
          }}
        >
          <path
            d="M6 3 L6 25 L12.2 19.6 L16.2 28.4 L19.4 26.9 L15.4 18.2 L23.5 18.2 Z"
            fill="#0f172a"
            stroke="#ffffff"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {scene.subtitle ? (
        <div
          style={{
            fontSize: compact ? 18 : 24,
            fontWeight: 480,
            color: secondaryInk,
            opacity: clamp((scene.progress - 0.18) / 0.24, 0, 1),
            maxWidth: "70%",
            textAlign: "center",
          }}
        >
          {scene.subtitle}
        </div>
      ) : null}
    </div>
  );
};
