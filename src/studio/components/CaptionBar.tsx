import type React from "react";
import type { CaptionFrameState } from "../../motion/index.js";
import type { ThemePalette } from "../themes.js";

export interface CaptionBarProps {
  caption: CaptionFrameState;
  theme: ThemePalette;
  canvasWidth: number;
}

export const CaptionBar: React.FC<CaptionBarProps> = ({ caption, theme, canvasWidth }) => {
  if (!caption.visible || !caption.text) {
    return null;
  }

  const compact = canvasWidth <= 1080;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: compact ? 20 : 28,
        display: "flex",
        justifyContent: "center",
        paddingLeft: 32,
        paddingRight: 32,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          opacity: caption.opacity,
          transform: `translateY(${caption.translateYPx}px)`,
          backgroundColor: theme.captionBg,
          color: theme.captionText,
          border: `1px solid ${theme.captionBorder}`,
          borderRadius: 999,
          padding: compact ? "8px 18px" : "11px 24px",
          fontSize: compact ? 16 : 21,
          fontWeight: 500,
          lineHeight: 1.3,
          letterSpacing: "-0.01em",
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', sans-serif",
          boxShadow: "0 14px 36px rgba(0, 0, 0, 0.34)",
          maxWidth: "82%",
          textAlign: "center",
        }}
      >
        {caption.text}
      </div>
    </div>
  );
};
