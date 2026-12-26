import type React from "react";
import type { CursorFrameState } from "../../motion/index.js";

export interface SyntheticCursorProps {
  cursor: CursorFrameState;
  cameraScale: number;
  sizePx: number;
  rippleColor: string;
}

export const SyntheticCursor: React.FC<SyntheticCursorProps> = ({
  cursor,
  cameraScale,
  sizePx,
  rippleColor,
}) => {
  if (!cursor.visible) {
    return null;
  }

  // Subtly counter-scale cursor when zoomed in so pointer remains crisp and well-proportioned
  const zoomCompensation = 1 / Math.pow(Math.max(1, cameraScale), 0.35);
  const renderedScale = cursor.scale * zoomCompensation;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      {cursor.ripples.map((ripple, index) => {
        const diameter = Math.max(2, ripple.radiusPx * 2 * zoomCompensation);
        return (
          <div
            key={`${index}-${Math.round(ripple.x)}-${Math.round(ripple.y)}`}
            style={{
              position: "absolute",
              left: `${ripple.normX * 100}%`,
              top: `${ripple.normY * 100}%`,
              width: diameter,
              height: diameter,
              borderRadius: "50%",
              transform: "translate(-50%, -50%)",
              border: `2px solid ${rippleColor}`,
              backgroundColor: rippleColor.replace(/[\d.]+\)$/, "0.14)"),
              opacity: ripple.opacity,
              boxSizing: "border-box",
            }}
          />
        );
      })}

      <div
        style={{
          position: "absolute",
          left: `${cursor.normX * 100}%`,
          top: `${cursor.normY * 100}%`,
          transform: `translate(-3px, -2px) scale(${renderedScale}) rotate(${cursor.tiltDeg}deg)`,
          transformOrigin: "3px 2px",
          filter: "drop-shadow(0 4px 8px rgba(0, 0, 0, 0.42))",
        }}
      >
        <svg
          width={sizePx}
          height={Math.round(sizePx * 1.15)}
          viewBox="0 0 24 28"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M3.2 2.2L20.4 13.6C21.3 14.2 21.0 15.6 19.9 15.8L12.7 17.0L9.4 23.8C8.9 24.8 7.4 24.5 7.3 23.4L3.0 3.3C2.8 2.6 3.0 2.1 3.2 2.2Z"
            fill="#0b0f19"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
};
