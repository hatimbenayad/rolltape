import type React from "react";
import { clamp } from "../../motion/bezier.js";
import type { SceneOverlay, SceneOverlayAccent } from "../../schema/index.js";
import type { ThemePalette } from "../themes.js";

export interface OverlayMotionState {
  visible: boolean;
  opacity: number;
  scale: number;
  floatXPx: number;
  floatYPx: number;
  rotateDeg: number;
  toggleOn: boolean;
}

export function computeOverlayMotion(
  overlay: SceneOverlay,
  elapsedMs: number,
  sceneProgress: number,
  frame: number,
  fps: number,
  index: number,
): OverlayMotionState {
  const localMs = elapsedMs - overlay.delayMs;
  if (localMs < 0) {
    return {
      visible: false,
      opacity: 0,
      scale: 0,
      floatXPx: 0,
      floatYPx: 0,
      rotateDeg: overlay.rotateDeg,
      toggleOn: false,
    };
  }

  // Elastic spring-overshoot entrance over ~420ms
  const t = clamp(localMs / 420, 0, 1);
  const springScale =
    t >= 1 ? 1 : 1 - Math.exp(-6.5 * t) * Math.cos(9.5 * t);
  const opacityIn = clamp(localMs / 150, 0, 1);
  const exitFactor = sceneProgress > 0.91 ? clamp((1 - sceneProgress) / 0.09, 0, 1) : 1;

  // Continuous gentle parallax float so every micro-component feels alive
  const sec = frame / Math.max(1, fps);
  const floatXPx = Math.round(Math.cos(sec * 1.65 + index * 1.3) * 5.5 * 100) / 100;
  const floatYPx = Math.round(Math.sin(sec * 2.15 + index * 1.7) * 7.5 * 100) / 100;
  const rotDrift = Math.sin(sec * 1.35 + index * 1.1) * 1.6;

  return {
    visible: opacityIn * exitFactor > 0.01,
    opacity: Math.round(opacityIn * exitFactor * 1000) / 1000,
    scale: Math.round(Math.max(0, springScale) * 1000) / 1000,
    floatXPx,
    floatYPx,
    rotateDeg: Math.round((overlay.rotateDeg + rotDrift) * 100) / 100,
    toggleOn: localMs >= 460,
  };
}

function getAccentColors(
  accent: SceneOverlayAccent,
  theme: ThemePalette,
): { bg: string; fg: string; glow: string; dot: string } {
  switch (accent) {
    case "danger":
      return {
        bg: "linear-gradient(135deg, #fb7185 0%, #ef4444 100%)",
        fg: "#ffffff",
        glow: "rgba(239, 68, 68, 0.34)",
        dot: "#ef4444",
      };
    case "success":
      return {
        bg: "linear-gradient(135deg, #34d399 0%, #10b981 100%)",
        fg: "#ffffff",
        glow: "rgba(16, 185, 129, 0.32)",
        dot: "#10b981",
      };
    case "neutral":
      return {
        bg: theme.isLight ? "rgba(15, 23, 42, 0.88)" : "rgba(248, 250, 252, 0.92)",
        fg: theme.isLight ? "#ffffff" : "#0f172a",
        glow: "rgba(15, 23, 42, 0.18)",
        dot: "#64748b",
      };
    case "primary":
    default:
      return {
        bg: theme.accentGradient,
        fg: "#ffffff",
        glow: theme.glowCss,
        dot: theme.accentColor,
      };
  }
}

export interface FloatingOverlaysProps {
  overlays?: readonly SceneOverlay[];
  elapsedMs: number;
  sceneProgress: number;
  frame: number;
  fps: number;
  theme: ThemePalette;
  canvasWidth: number;
}

export const FloatingOverlays: React.FC<FloatingOverlaysProps> = ({
  overlays,
  elapsedMs,
  sceneProgress,
  frame,
  fps,
  theme,
  canvasWidth,
}) => {
  if (!overlays || overlays.length === 0) {
    return null;
  }

  const compact = canvasWidth <= 1080;
  const surfaceBg = theme.isLight ? "rgba(255, 255, 255, 0.92)" : "rgba(15, 23, 42, 0.84)";
  const surfaceBorder = theme.isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.15)";
  const surfaceShadow = theme.isLight
    ? "0 16px 40px rgba(15, 23, 42, 0.12), 0 4px 12px rgba(15, 23, 42, 0.06)"
    : "0 18px 46px rgba(0, 0, 0, 0.45), 0 4px 12px rgba(0, 0, 0, 0.28)";
  const inkPrimary = theme.isLight ? "#0f172a" : "#f8fafc";
  const inkMuted = theme.isLight ? "#64748b" : "#94a3b8";

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 42,
      }}
    >
      {overlays.map((overlay, idx) => {
        const m = computeOverlayMotion(overlay, elapsedMs, sceneProgress, frame, fps, idx);
        if (!m.visible) return null;

        const colors = getAccentColors(overlay.accent, theme);
        const wrapperStyle: React.CSSProperties = {
          position: "absolute",
          left: `${overlay.xPct}%`,
          top: `${overlay.yPct}%`,
          opacity: m.opacity,
          transform: `translate(-50%, -50%) translate3d(${m.floatXPx}px, ${m.floatYPx}px, 0) rotate(${m.rotateDeg}deg) scale(${m.scale})`,
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
          willChange: "transform, opacity",
        };

        if (overlay.type === "sparkle") {
          const size = compact ? 30 : 42;
          const spin = Math.round(((frame / Math.max(1, fps)) * 38 + idx * 45) * 10) / 10;
          return (
            <div key={`${overlay.label}-${idx}`} style={wrapperStyle}>
              <svg
                width={size}
                height={size}
                viewBox="0 0 48 48"
                style={{
                  transform: `rotate(${spin}deg)`,
                  filter: `drop-shadow(0 0 12px ${colors.dot})`,
                }}
              >
                <path
                  d="M24 2 C25.5 16 32 22.5 46 24 C32 25.5 25.5 32 24 46 C22.5 32 16 25.5 2 24 C16 22.5 22.5 16 24 2 Z"
                  fill={colors.dot}
                />
              </svg>
            </div>
          );
        }

        if (overlay.type === "badge") {
          return (
            <div
              key={`${overlay.label}-${idx}`}
              style={{
                ...wrapperStyle,
                padding: compact ? "7px 16px" : "10px 22px",
                borderRadius: 999,
                background: colors.bg,
                color: colors.fg,
                fontSize: compact ? 15 : 21,
                fontWeight: 750,
                letterSpacing: "-0.015em",
                boxShadow: `0 14px 34px ${colors.glow}, inset 0 1px 0 rgba(255,255,255,0.28)`,
                whiteSpace: "nowrap",
              }}
            >
              {overlay.label}
            </div>
          );
        }

        if (overlay.type === "notification") {
          const initial = (overlay.sublabel ?? overlay.label).trim().charAt(0).toUpperCase() || "S";
          return (
            <div
              key={`${overlay.label}-${idx}`}
              style={{
                ...wrapperStyle,
                display: "flex",
                alignItems: "center",
                gap: compact ? 10 : 12,
                padding: compact ? "9px 14px" : "11px 18px",
                borderRadius: 16,
                backgroundColor: surfaceBg,
                border: `1px solid ${surfaceBorder}`,
                boxShadow: surfaceShadow,
                backdropFilter: "blur(14px)",
                maxWidth: compact ? 250 : 340,
              }}
            >
              <div
                style={{
                  width: compact ? 30 : 36,
                  height: compact ? 30 : 36,
                  borderRadius: "50%",
                  background: colors.bg,
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: compact ? 13 : 15,
                  fontWeight: 750,
                  flexShrink: 0,
                  boxShadow: `0 4px 12px ${colors.glow}`,
                }}
              >
                {initial}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {overlay.sublabel ? (
                  <span
                    style={{
                      fontSize: compact ? 10.5 : 12,
                      fontWeight: 600,
                      color: inkMuted,
                      lineHeight: 1.15,
                    }}
                  >
                    {overlay.sublabel}
                  </span>
                ) : null}
                <span
                  style={{
                    fontSize: compact ? 13 : 15.5,
                    fontWeight: 600,
                    color: inkPrimary,
                    lineHeight: 1.25,
                    whiteSpace: "nowrap",
                  }}
                >
                  {overlay.label}
                </span>
              </div>
            </div>
          );
        }

        if (overlay.type === "toggle") {
          const trackW = compact ? 38 : 48;
          const trackH = compact ? 22 : 28;
          const knob = trackH - 6;
          return (
            <div
              key={`${overlay.label}-${idx}`}
              style={{
                ...wrapperStyle,
                display: "inline-flex",
                alignItems: "center",
                gap: compact ? 10 : 14,
                padding: compact ? "8px 14px" : "11px 18px",
                borderRadius: 999,
                backgroundColor: surfaceBg,
                border: `1px solid ${surfaceBorder}`,
                boxShadow: surfaceShadow,
                backdropFilter: "blur(14px)",
                whiteSpace: "nowrap",
              }}
            >
              <span
                style={{
                  fontSize: compact ? 13.5 : 17,
                  fontWeight: 650,
                  color: inkPrimary,
                  letterSpacing: "-0.015em",
                }}
              >
                {overlay.label}
              </span>
              <div
                style={{
                  width: trackW,
                  height: trackH,
                  borderRadius: 999,
                  background: m.toggleOn ? colors.bg : "rgba(148, 163, 184, 0.36)",
                  padding: 3,
                  boxSizing: "border-box",
                  display: "flex",
                  alignItems: "center",
                  boxShadow: m.toggleOn ? `0 0 16px ${colors.glow}` : "none",
                }}
              >
                <div
                  style={{
                    width: knob,
                    height: knob,
                    borderRadius: "50%",
                    backgroundColor: "#ffffff",
                    boxShadow: "0 2px 6px rgba(0, 0, 0, 0.22)",
                    transform: `translateX(${m.toggleOn ? trackW - knob - 6 : 0}px)`,
                  }}
                />
              </div>
            </div>
          );
        }

        // Default "pill"
        return (
          <div
            key={`${overlay.label}-${idx}`}
            style={{
              ...wrapperStyle,
              display: "inline-flex",
              alignItems: "center",
              gap: compact ? 8 : 10,
              padding: compact ? "8px 14px" : "10px 18px",
              borderRadius: 999,
              backgroundColor: surfaceBg,
              border: `1px solid ${surfaceBorder}`,
              boxShadow: surfaceShadow,
              backdropFilter: "blur(14px)",
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                width: compact ? 8 : 10,
                height: compact ? 8 : 10,
                borderRadius: "50%",
                backgroundColor: colors.dot,
                boxShadow: `0 0 10px ${colors.dot}`,
              }}
            />
            <span
              style={{
                fontSize: compact ? 13.5 : 16.5,
                fontWeight: 650,
                color: inkPrimary,
                letterSpacing: "-0.015em",
              }}
            >
              {overlay.label}
            </span>
            {overlay.sublabel ? (
              <span
                style={{
                  fontSize: compact ? 11.5 : 13.5,
                  fontWeight: 500,
                  color: inkMuted,
                }}
              >
                {overlay.sublabel}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};
