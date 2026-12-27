import type React from "react";
import type { SpotlightFrameState } from "../../motion/index.js";

export interface SpotlightCutoutGeometry {
  d: string;
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

export function buildSpotlightCutoutPath(
  normBox: SpotlightFrameState["normBox"],
  canvasWidth: number,
  canvasHeight: number,
  borderRadiusPx: number,
): SpotlightCutoutGeometry {
  const w = Math.max(1, canvasWidth);
  const h = Math.max(1, canvasHeight);
  const x = Math.round(Math.max(0, Math.min(1, normBox.x)) * w * 100) / 100;
  const y = Math.round(Math.max(0, Math.min(1, normBox.y)) * h * 100) / 100;
  const rw = Math.round(Math.max(1, Math.min(w - x, normBox.width * w)) * 100) / 100;
  const rh = Math.round(Math.max(1, Math.min(h - y, normBox.height * h)) * 100) / 100;
  const r = Math.round(Math.max(0, Math.min(borderRadiusPx, rw / 2, rh / 2)) * 100) / 100;

  const outer = `M 0 0 H ${w} V ${h} H 0 Z`;
  const inner =
    r > 0
      ? `M ${x + r} ${y} H ${x + rw - r} A ${r} ${r} 0 0 1 ${x + rw} ${y + r} V ${y + rh - r} A ${r} ${r} 0 0 1 ${x + rw - r} ${y + rh} H ${x + r} A ${r} ${r} 0 0 1 ${x} ${y + rh - r} V ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} Z`
      : `M ${x} ${y} H ${x + rw} V ${y + rh} H ${x} Z`;

  return {
    d: `${outer} ${inner}`,
    x,
    y,
    width: rw,
    height: rh,
    radius: r,
  };
}

export interface FocusSpotlightProps {
  spotlight: SpotlightFrameState;
  width: number;
  height: number;
  accentColor: string;
}

export const FocusSpotlight: React.FC<FocusSpotlightProps> = ({
  spotlight,
  width,
  height,
  accentColor,
}) => {
  if (!spotlight.active || spotlight.opacity <= 0.005) {
    return null;
  }

  const geom = buildSpotlightCutoutPath(
    spotlight.normBox,
    width,
    height,
    spotlight.borderRadiusPx,
  );
  const rimOpacity = Math.min(0.92, Math.max(0.25, spotlight.opacity * 2.1));

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 20,
      }}
    >
      <path
        d={geom.d}
        fill="#050812"
        fillOpacity={spotlight.opacity}
        fillRule="evenodd"
      />
      <rect
        x={geom.x}
        y={geom.y}
        width={geom.width}
        height={geom.height}
        rx={geom.radius}
        ry={geom.radius}
        fill="none"
        stroke={accentColor}
        strokeWidth={6}
        strokeOpacity={rimOpacity * 0.24}
      />
      <rect
        x={geom.x}
        y={geom.y}
        width={geom.width}
        height={geom.height}
        rx={geom.radius}
        ry={geom.radius}
        fill="none"
        stroke={accentColor}
        strokeWidth={2}
        strokeOpacity={rimOpacity}
      />
    </svg>
  );
};
