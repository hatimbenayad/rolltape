import type React from "react";
import type { ThemePalette } from "../themes.js";

export interface BackdropOrbState {
  xPct: number;
  yPct: number;
  scale: number;
}

export function computeBackdropOrbPositions(
  frame: number,
  fps: number,
): readonly [BackdropOrbState, BackdropOrbState, BackdropOrbState] {
  const t = frame / Math.max(1, fps);
  const orb1: BackdropOrbState = {
    xPct: Math.round((20 + Math.sin(t * 0.45) * 10) * 100) / 100,
    yPct: Math.round((18 + Math.cos(t * 0.38) * 9) * 100) / 100,
    scale: Math.round((1 + Math.sin(t * 0.5) * 0.08) * 1000) / 1000,
  };
  const orb2: BackdropOrbState = {
    xPct: Math.round((80 + Math.cos(t * 0.42) * 11) * 100) / 100,
    yPct: Math.round((78 + Math.sin(t * 0.35) * 10) * 100) / 100,
    scale: Math.round((1 + Math.cos(t * 0.44) * 0.1) * 1000) / 1000,
  };
  const orb3: BackdropOrbState = {
    xPct: Math.round((52 + Math.sin(t * 0.32 + 1.2) * 14) * 100) / 100,
    yPct: Math.round((46 + Math.cos(t * 0.29 + 0.7) * 12) * 100) / 100,
    scale: Math.round((1 + Math.sin(t * 0.37 + 0.5) * 0.09) * 1000) / 1000,
  };
  return [orb1, orb2, orb3];
}

export interface AnimatedBackdropProps {
  theme: ThemePalette;
  frame: number;
  fps: number;
}

export const AnimatedBackdrop: React.FC<AnimatedBackdropProps> = ({
  theme,
  frame,
  fps,
}) => {
  const orbs = computeBackdropOrbPositions(frame, fps);
  const curtainDriftPct = ((frame / Math.max(1, fps)) * 2.5) % 16;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: theme.backgroundCss,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      {orbs.map((orb, idx) => (
        <div
          key={idx}
          style={{
            position: "absolute",
            left: `${orb.xPct}%`,
            top: `${orb.yPct}%`,
            width: idx === 2 ? "62%" : "56%",
            height: idx === 2 ? "62%" : "56%",
            transform: `translate(-50%, -50%) scale(${orb.scale})`,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${theme.orbColors[idx]} 0%, transparent 68%)`,
            filter: "blur(36px)",
          }}
        />
      ))}

      {theme.lightCurtain ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "repeating-linear-gradient(90deg, rgba(255,255,255,0.28) 0px, rgba(255,255,255,0.28) 28px, transparent 28px, transparent 68px)",
            backgroundPosition: `${curtainDriftPct}% 0`,
            opacity: 0.45,
          }}
        />
      ) : null}
    </div>
  );
};
