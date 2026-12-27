import type React from "react";
import type { BrandPosition, BrandWatermarkConfig } from "../../schema/index.js";
import type { ThemePalette } from "../themes.js";

export function getBrandPositionStyle(
  position: BrandPosition,
  insetPx: number,
): Pick<React.CSSProperties, "top" | "bottom" | "left" | "right"> {
  switch (position) {
    case "top-left":
      return { top: insetPx, left: insetPx };
    case "top-right":
      return { top: insetPx, right: insetPx };
    case "bottom-left":
      return { bottom: insetPx, left: insetPx };
    case "bottom-right":
      return { bottom: insetPx, right: insetPx };
  }
}

export interface BrandWatermarkProps {
  brand: BrandWatermarkConfig;
  theme: ThemePalette;
  canvasWidth: number;
}

export const BrandWatermark: React.FC<BrandWatermarkProps> = ({
  brand,
  theme,
  canvasWidth,
}) => {
  if (!brand.name && !brand.badge) {
    return null;
  }

  const compact = canvasWidth <= 1080;
  const insetPx = compact ? 22 : 34;
  const posStyle = getBrandPositionStyle(brand.position, insetPx);
  const pillBg = theme.isLight ? "rgba(255, 255, 255, 0.82)" : "rgba(15, 23, 42, 0.62)";
  const pillBorder = theme.isLight ? "rgba(15, 23, 42, 0.1)" : "rgba(255, 255, 255, 0.14)";
  const textColor = theme.isLight ? "#0f172a" : "#f8fafc";
  const badgeBg = theme.isLight ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.12)";
  const badgeText = theme.isLight ? "#334155" : "#e2e8f0";

  return (
    <div
      style={{
        position: "absolute",
        ...posStyle,
        zIndex: 55,
        display: "inline-flex",
        alignItems: "center",
        gap: compact ? 8 : 10,
        padding: compact ? "6px 12px" : "8px 15px",
        borderRadius: 999,
        backgroundColor: pillBg,
        border: `1px solid ${pillBorder}`,
        boxShadow: theme.isLight
          ? "0 8px 24px rgba(15, 23, 42, 0.08)"
          : "0 10px 28px rgba(0, 0, 0, 0.34)",
        backdropFilter: "blur(12px)",
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          width: compact ? 8 : 9,
          height: compact ? 8 : 9,
          borderRadius: "50%",
          backgroundColor: theme.accentColor,
          boxShadow: `0 0 10px ${theme.accentColor}`,
          flexShrink: 0,
        }}
      />
      {brand.name ? (
        <span
          style={{
            color: textColor,
            fontSize: compact ? 13 : 15,
            fontWeight: 650,
            letterSpacing: "-0.015em",
            lineHeight: 1,
          }}
        >
          {brand.name}
        </span>
      ) : null}
      {brand.badge ? (
        <span
          style={{
            padding: compact ? "2px 7px" : "3px 8px",
            borderRadius: 999,
            backgroundColor: badgeBg,
            color: badgeText,
            fontSize: compact ? 10.5 : 11.5,
            fontWeight: 600,
            letterSpacing: "0.03em",
            lineHeight: 1.1,
          }}
        >
          {brand.badge}
        </span>
      ) : null}
    </div>
  );
};
