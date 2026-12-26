import type React from "react";
import type { WindowFrameStyle } from "../../schema/index.js";

export interface WindowFrameProps {
  style: WindowFrameStyle;
  width: number;
  height: number;
  titlebarHeight: number;
  borderRadiusPx: number;
  urlDisplay: string;
  glowColor: string;
  children: React.ReactNode;
}

export const WindowFrame: React.FC<WindowFrameProps> = ({
  style,
  width,
  height,
  titlebarHeight,
  borderRadiusPx,
  urlDisplay,
  glowColor,
  children,
}) => {
  const isNone = style === "none";
  const isLight = style === "macos-light";
  const hasTitlebar = titlebarHeight > 0 && (style === "macos-dark" || style === "macos-light");
  const radius = isNone ? 0 : borderRadiusPx;

  const borderColor = isLight ? "rgba(15, 23, 42, 0.14)" : "rgba(255, 255, 255, 0.14)";
  const titlebarBg = isLight
    ? "linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%)"
    : "linear-gradient(180deg, rgba(32, 36, 48, 0.98) 0%, rgba(20, 23, 33, 0.98) 100%)";
  const titlebarDivider = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.08)";
  const urlPillBg = isLight ? "rgba(15, 23, 42, 0.06)" : "rgba(255, 255, 255, 0.07)";
  const urlPillText = isLight ? "#475569" : "rgba(226, 232, 240, 0.78)";
  const dotSize = titlebarHeight <= 28 ? 9 : 11;

  return (
    <div
      style={{
        width,
        height,
        borderRadius: radius,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        backgroundColor: isLight ? "#ffffff" : "#0b0f19",
        border: isNone ? "none" : `1px solid ${borderColor}`,
        boxShadow: isNone
          ? "none"
          : `0 34px 96px rgba(0, 0, 0, 0.56), 0 10px 28px rgba(0, 0, 0, 0.34), 0 0 64px ${glowColor}`,
      }}
    >
      {hasTitlebar ? (
        <div
          style={{
            height: titlebarHeight,
            minHeight: titlebarHeight,
            background: titlebarBg,
            borderBottom: `1px solid ${titlebarDivider}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            paddingLeft: 14,
            paddingRight: 14,
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 14,
              display: "flex",
              alignItems: "center",
              gap: 7,
            }}
          >
            <span
              style={{
                width: dotSize,
                height: dotSize,
                borderRadius: "50%",
                backgroundColor: "#ff5f57",
                boxShadow: "inset 0 0 0 0.75px rgba(0,0,0,0.18)",
              }}
            />
            <span
              style={{
                width: dotSize,
                height: dotSize,
                borderRadius: "50%",
                backgroundColor: "#febc2e",
                boxShadow: "inset 0 0 0 0.75px rgba(0,0,0,0.16)",
              }}
            />
            <span
              style={{
                width: dotSize,
                height: dotSize,
                borderRadius: "50%",
                backgroundColor: "#28c840",
                boxShadow: "inset 0 0 0 0.75px rgba(0,0,0,0.16)",
              }}
            />
          </div>

          <div
            style={{
              padding: titlebarHeight <= 28 ? "2px 12px" : "3px 16px",
              borderRadius: 7,
              backgroundColor: urlPillBg,
              color: urlPillText,
              fontSize: titlebarHeight <= 28 ? 11 : 12.5,
              fontWeight: 500,
              letterSpacing: "0.01em",
              fontFamily:
                "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
              maxWidth: "56%",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {urlDisplay}
          </div>
        </div>
      ) : null}

      <div
        style={{
          position: "relative",
          width: "100%",
          flex: 1,
          overflow: "hidden",
          backgroundColor: "#0b0f19",
        }}
      >
        {children}
      </div>
    </div>
  );
};
