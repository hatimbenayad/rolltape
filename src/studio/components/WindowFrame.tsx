import type React from "react";
import type { Camera3DFrameState } from "../../motion/index.js";
import type { WindowFrameStyle } from "../../schema/index.js";

export interface IphoneBezelMetrics {
  bezelPx: number;
  outerRadiusPx: number;
  innerRadiusPx: number;
  islandWidthPx: number;
  islandHeightPx: number;
  islandTopPx: number;
  homeBarWidthPx: number;
}

export function isIphoneFrameStyle(style: WindowFrameStyle): boolean {
  return style === "iphone-dark" || style === "iphone-light";
}

export function getIphoneBezelMetrics(
  windowWidth: number,
  windowHeight: number,
): IphoneBezelMetrics {
  const shortEdge = Math.max(120, Math.min(windowWidth, windowHeight));
  const bezelPx = Math.max(8, Math.round(shortEdge * 0.028));
  const outerRadiusPx = Math.max(36, Math.round(shortEdge * 0.135));
  const innerRadiusPx = Math.max(24, outerRadiusPx - bezelPx);
  const islandWidthPx = Math.max(76, Math.round(windowWidth * 0.27));
  const islandHeightPx = Math.max(20, Math.round(windowWidth * 0.072));
  const islandTopPx = Math.max(10, Math.round(bezelPx * 0.95));
  const homeBarWidthPx = Math.max(96, Math.round(windowWidth * 0.34));

  return {
    bezelPx,
    outerRadiusPx,
    innerRadiusPx,
    islandWidthPx,
    islandHeightPx,
    islandTopPx,
    homeBarWidthPx,
  };
}

export function buildWindow3DTransform(camera3d?: Camera3DFrameState): string | undefined {
  if (!camera3d || !camera3d.enabled) {
    return undefined;
  }

  return `perspective(${camera3d.perspectivePx}px) rotateX(${camera3d.rotateXDeg}deg) rotateY(${camera3d.rotateYDeg}deg) rotateZ(${camera3d.rotateZDeg}deg)`;
}

export function computeSheenGradient(sheenPos: number, isLight: boolean): string {
  const clamped = Math.max(0, Math.min(1, sheenPos));
  const centerPct = Math.round((15 + clamped * 70) * 10) / 10;
  const startPct = Math.round((centerPct - 18) * 10) / 10;
  const endPct = Math.round((centerPct + 18) * 10) / 10;
  const peakAlpha = isLight ? 0.24 : 0.13;
  const softAlpha = isLight ? 0.09 : 0.045;

  return `linear-gradient(122deg, rgba(255,255,255,0) ${startPct}%, rgba(255,255,255,${softAlpha}) ${Math.round((centerPct - 7) * 10) / 10}%, rgba(255,255,255,${peakAlpha}) ${centerPct}%, rgba(255,255,255,${softAlpha}) ${Math.round((centerPct + 7) * 10) / 10}%, rgba(255,255,255,0) ${endPct}%)`;
}

export interface WindowFrameProps {
  style: WindowFrameStyle;
  width: number;
  height: number;
  titlebarHeight: number;
  borderRadiusPx: number;
  urlDisplay: string;
  glowColor: string;
  camera3d?: Camera3DFrameState;
  sheen?: boolean;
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
  camera3d,
  sheen = true,
  children,
}) => {
  const isNone = style === "none";
  const isIphone = isIphoneFrameStyle(style);
  const isLight = style === "macos-light" || style === "iphone-light";
  const hasTitlebar = titlebarHeight > 0 && (style === "macos-dark" || style === "macos-light");
  const radius = isNone ? 0 : borderRadiusPx;
  const transform3d = buildWindow3DTransform(camera3d);
  const showSheen = Boolean(camera3d?.enabled && sheen && !isNone);

  const stageWrapperStyle: React.CSSProperties = {
    width,
    height,
    position: "relative",
    transformOrigin: "50% 50%",
    transform: transform3d,
    transformStyle: transform3d ? "preserve-3d" : undefined,
    willChange: transform3d ? "transform" : undefined,
  };

  if (isIphone) {
    const metrics = getIphoneBezelMetrics(width, height);
    const titaniumBg = isLight
      ? "linear-gradient(145deg, #f3f4f6 0%, #d1d5db 48%, #e5e7eb 100%)"
      : "linear-gradient(145deg, #3f3f46 0%, #18181b 45%, #27272a 100%)";
    const titaniumEdge = isLight ? "rgba(255, 255, 255, 0.9)" : "rgba(255, 255, 255, 0.22)";
    const titaniumShadow = isLight
      ? `0 36px 90px rgba(15, 23, 42, 0.28), 0 12px 30px rgba(15, 23, 42, 0.16), 0 0 64px ${glowColor}`
      : `0 40px 104px rgba(0, 0, 0, 0.62), 0 12px 32px rgba(0, 0, 0, 0.38), 0 0 68px ${glowColor}`;

    return (
      <div style={stageWrapperStyle}>
        <div
          style={{
            width,
            height,
            borderRadius: metrics.outerRadiusPx,
            padding: metrics.bezelPx,
            boxSizing: "border-box",
            background: titaniumBg,
            border: `1.5px solid ${titaniumEdge}`,
            boxShadow: titaniumShadow,
            position: "relative",
            display: "flex",
          }}
        >
          {/* Inner OLED bezel + screen mask */}
          <div
            style={{
              position: "relative",
              flex: 1,
              borderRadius: metrics.innerRadiusPx,
              overflow: "hidden",
              backgroundColor: "#05070d",
              boxShadow: "inset 0 0 0 2px rgba(0, 0, 0, 0.85)",
            }}
          >
            {children}

            {/* Centered Dynamic Island pill */}
            <div
              style={{
                position: "absolute",
                top: metrics.islandTopPx,
                left: "50%",
                transform: "translateX(-50%)",
                width: metrics.islandWidthPx,
                height: metrics.islandHeightPx,
                borderRadius: 999,
                backgroundColor: "#050507",
                boxShadow:
                  "0 2px 10px rgba(0, 0, 0, 0.45), inset 0 0 0 0.75px rgba(255, 255, 255, 0.08)",
                zIndex: 40,
                pointerEvents: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                paddingRight: Math.max(8, Math.round(metrics.islandHeightPx * 0.32)),
                boxSizing: "border-box",
              }}
            >
              <span
                style={{
                  width: Math.max(7, Math.round(metrics.islandHeightPx * 0.36)),
                  height: Math.max(7, Math.round(metrics.islandHeightPx * 0.36)),
                  borderRadius: "50%",
                  background:
                    "radial-gradient(circle at 35% 35%, #38bdf8 0%, #1e3a8a 45%, #090d16 100%)",
                  opacity: 0.75,
                }}
              />
            </div>

            {/* Bottom iOS home indicator */}
            <div
              style={{
                position: "absolute",
                bottom: Math.max(8, Math.round(metrics.bezelPx * 0.75)),
                left: "50%",
                transform: "translateX(-50%)",
                width: metrics.homeBarWidthPx,
                height: 4,
                borderRadius: 999,
                backgroundColor: "rgba(255, 255, 255, 0.58)",
                zIndex: 40,
                pointerEvents: "none",
              }}
            />

            {showSheen ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: computeSheenGradient(camera3d!.sheenPos, isLight),
                  pointerEvents: "none",
                  zIndex: 45,
                }}
              />
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  const borderColor = isLight ? "rgba(15, 23, 42, 0.14)" : "rgba(255, 255, 255, 0.14)";
  const titlebarBg = isLight
    ? "linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%)"
    : "linear-gradient(180deg, rgba(32, 36, 48, 0.98) 0%, rgba(20, 23, 33, 0.98) 100%)";
  const titlebarDivider = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.08)";
  const urlPillBg = isLight ? "rgba(15, 23, 42, 0.06)" : "rgba(255, 255, 255, 0.07)";
  const urlPillText = isLight ? "#475569" : "rgba(226, 232, 240, 0.78)";
  const dotSize = titlebarHeight <= 28 ? 9 : 11;
  const windowShadow = isNone
    ? "none"
    : isLight
      ? `0 34px 92px rgba(15, 23, 42, 0.24), 0 10px 28px rgba(15, 23, 42, 0.14), 0 0 64px ${glowColor}`
      : `0 34px 96px rgba(0, 0, 0, 0.56), 0 10px 28px rgba(0, 0, 0, 0.34), 0 0 64px ${glowColor}`;

  return (
    <div style={stageWrapperStyle}>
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
          boxShadow: windowShadow,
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
            backgroundColor: isLight ? "#ffffff" : "#0b0f19",
          }}
        >
          {children}
        </div>

        {showSheen ? (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: computeSheenGradient(camera3d!.sheenPos, isLight),
              pointerEvents: "none",
              zIndex: 45,
            }}
          />
        ) : null}
      </div>
    </div>
  );
};
