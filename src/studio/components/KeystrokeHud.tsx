import type React from "react";
import type { KeystrokeHudState } from "../../motion/index.js";
import type { ThemePalette } from "../themes.js";

export interface KeystrokeHudProps {
  hud: KeystrokeHudState;
  theme: ThemePalette;
  compact?: boolean;
}

export const KeystrokeHud: React.FC<KeystrokeHudProps> = ({ hud, theme, compact = false }) => {
  if (!hud.visible || !hud.label) {
    return null;
  }

  return (
    <div
      style={{
        position: "absolute",
        right: compact ? 14 : 24,
        bottom: compact ? 14 : 24,
        opacity: hud.opacity,
        transform: `translateY(${(1 - hud.opacity) * 6}px)`,
        padding: compact ? "6px 12px" : "9px 16px",
        borderRadius: compact ? 9 : 12,
        backgroundColor: theme.hudBg,
        color: theme.hudText,
        border: `1px solid ${theme.hudBorder}`,
        boxShadow: "0 12px 32px rgba(0, 0, 0, 0.36)",
        display: "flex",
        alignItems: "center",
        gap: 8,
        fontFamily: hud.isShortcut
          ? "ui-monospace, 'SFMono-Regular', 'JetBrains Mono', Menlo, monospace"
          : "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
        fontSize: compact ? 13 : 16,
        fontWeight: hud.isShortcut ? 700 : 500,
        letterSpacing: hud.isShortcut ? "0.06em" : "0.01em",
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          width: 7,
          height: 7,
          borderRadius: "50%",
          backgroundColor: theme.rippleColor,
          flexShrink: 0,
        }}
      />
      <span>{hud.label}</span>
    </div>
  );
};
