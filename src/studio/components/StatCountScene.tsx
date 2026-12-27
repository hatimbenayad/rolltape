import type React from "react";
import { clamp } from "../../motion/bezier.js";
import type { SceneFrameMeta } from "../../motion/index.js";
import type { ThemePalette } from "../themes.js";

export function formatAnimatedStatValue(
  targetValue: number,
  progress: number,
  prefix = "",
  suffix = "",
): string {
  const t = clamp((progress - 0.05) / 0.56, 0, 1);
  const eased = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
  const current = targetValue * eased;
  const hasDecimal = !Number.isInteger(targetValue);
  const formatted = hasDecimal
    ? current.toFixed(1)
    : Math.round(current).toLocaleString("en-US");
  return `${prefix}${formatted}${suffix}`;
}

export interface StatCountSceneProps {
  scene: SceneFrameMeta;
  theme: ThemePalette;
  canvasWidth: number;
}

export const StatCountScene: React.FC<StatCountSceneProps> = ({
  scene,
  theme,
  canvasWidth,
}) => {
  const stat = scene.stat ?? {
    value: 100,
    suffix: "%",
    label: scene.headline ?? scene.title,
  };
  const compact = canvasWidth <= 1080;
  const numSize = compact ? 92 : 148;
  const labelSize = compact ? 28 : 42;
  const subSize = compact ? 18 : 24;

  const introT = clamp(scene.progress / 0.22, 0, 1);
  const introEase = 1 - Math.pow(1 - introT, 3);
  const badgeT = clamp((scene.progress - 0.34) / 0.24, 0, 1);
  const badgeScale =
    badgeT <= 0 ? 0 : badgeT >= 1 ? 1 : 1 - Math.exp(-6 * badgeT) * Math.cos(9 * badgeT);
  const exitOpacity = scene.progress > 0.9 ? clamp((1 - scene.progress) / 0.1, 0, 1) : 1;

  const displayNumber = formatAnimatedStatValue(
    stat.value,
    scene.progress,
    stat.prefix ?? "",
    stat.suffix ?? "",
  );
  const primaryInk = theme.isLight ? "#0f172a" : "#f8fafc";
  const secondaryInk = theme.isLight ? "rgba(15, 23, 42, 0.62)" : "rgba(226, 232, 240, 0.72)";

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: compact ? 12 : 18,
        opacity: exitOpacity,
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', sans-serif",
      }}
    >
      <div
        style={{
          position: "relative",
          display: "inline-flex",
          alignItems: "baseline",
          transform: `scale(${0.92 + 0.08 * introEase}) translateY(${(1 - introEase) * 20}px)`,
          opacity: introEase,
        }}
      >
        <span
          style={{
            fontSize: numSize,
            fontWeight: 800,
            letterSpacing: "-0.045em",
            lineHeight: 1,
            fontVariantNumeric: "tabular-nums",
            color: primaryInk,
          }}
        >
          {displayNumber}
        </span>

        {stat.badge ? (
          <div
            style={{
              position: "absolute",
              right: compact ? -28 : -54,
              bottom: compact ? -14 : -18,
              padding: compact ? "7px 16px" : "10px 24px",
              borderRadius: 999,
              background: "linear-gradient(135deg, #fb7185 0%, #ef4444 100%)",
              color: "#ffffff",
              fontSize: compact ? 18 : 26,
              fontWeight: 750,
              letterSpacing: "-0.015em",
              boxShadow: "0 16px 38px rgba(239, 68, 68, 0.36)",
              transform: `rotate(-8deg) scale(${Math.max(0, badgeScale)})`,
              whiteSpace: "nowrap",
            }}
          >
            {stat.badge}
          </div>
        ) : null}
      </div>

      <div
        style={{
          fontSize: labelSize,
          fontWeight: 700,
          letterSpacing: "-0.028em",
          backgroundImage: theme.accentGradient,
          WebkitBackgroundClip: "text",
          color: "transparent",
          opacity: introEase,
          marginTop: compact ? 8 : 14,
        }}
      >
        {stat.label}
      </div>

      {scene.subtitle ? (
        <div
          style={{
            fontSize: subSize,
            fontWeight: 480,
            color: secondaryInk,
            opacity: clamp((scene.progress - 0.16) / 0.24, 0, 1),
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
