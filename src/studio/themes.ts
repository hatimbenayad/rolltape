import type { StudioTheme } from "../schema/index.js";

export interface ThemePalette {
  id: StudioTheme;
  backgroundCss: string;
  glowCss: string;
  captionBg: string;
  captionText: string;
  captionBorder: string;
  hudBg: string;
  hudText: string;
  hudBorder: string;
  rippleColor: string;
}

export const STUDIO_THEMES: Record<string, ThemePalette> = {
  "studio-dark": {
    id: "studio-dark",
    backgroundCss:
      "radial-gradient(circle at 18% 15%, rgba(99, 102, 241, 0.34) 0%, rgba(15, 23, 42, 0) 48%), radial-gradient(circle at 84% 82%, rgba(56, 189, 248, 0.24) 0%, rgba(15, 23, 42, 0) 52%), linear-gradient(135deg, #070913 0%, #0f172a 52%, #111827 100%)",
    glowCss: "rgba(99, 102, 241, 0.18)",
    captionBg: "rgba(9, 11, 20, 0.84)",
    captionText: "#f8fafc",
    captionBorder: "rgba(255, 255, 255, 0.14)",
    hudBg: "rgba(15, 23, 42, 0.88)",
    hudText: "#f1f5f9",
    hudBorder: "rgba(148, 163, 184, 0.26)",
    rippleColor: "rgba(129, 140, 248, 0.9)",
  },
  aurora: {
    id: "aurora",
    backgroundCss:
      "radial-gradient(circle at 15% 20%, rgba(16, 185, 129, 0.42) 0%, transparent 50%), radial-gradient(circle at 82% 18%, rgba(56, 189, 248, 0.38) 0%, transparent 48%), radial-gradient(circle at 52% 90%, rgba(139, 92, 246, 0.42) 0%, transparent 52%), linear-gradient(145deg, #04131c 0%, #0b1b2b 55%, #161032 100%)",
    glowCss: "rgba(45, 212, 191, 0.22)",
    captionBg: "rgba(6, 16, 26, 0.84)",
    captionText: "#f0fdfa",
    captionBorder: "rgba(45, 212, 191, 0.28)",
    hudBg: "rgba(8, 22, 34, 0.88)",
    hudText: "#ecfeff",
    hudBorder: "rgba(45, 212, 191, 0.3)",
    rippleColor: "rgba(45, 212, 191, 0.92)",
  },
  sunset: {
    id: "sunset",
    backgroundCss:
      "radial-gradient(circle at 20% 22%, rgba(251, 146, 60, 0.48) 0%, transparent 52%), radial-gradient(circle at 82% 24%, rgba(244, 63, 94, 0.45) 0%, transparent 50%), radial-gradient(circle at 50% 88%, rgba(168, 85, 247, 0.42) 0%, transparent 54%), linear-gradient(135deg, #1f1024 0%, #3b1332 48%, #1e1036 100%)",
    glowCss: "rgba(251, 113, 133, 0.22)",
    captionBg: "rgba(24, 11, 28, 0.85)",
    captionText: "#fff7ed",
    captionBorder: "rgba(253, 186, 116, 0.28)",
    hudBg: "rgba(28, 13, 32, 0.88)",
    hudText: "#fff1f2",
    hudBorder: "rgba(251, 113, 133, 0.32)",
    rippleColor: "rgba(251, 146, 60, 0.95)",
  },
  slate: {
    id: "slate",
    backgroundCss:
      "radial-gradient(circle at 50% 0%, rgba(148, 163, 184, 0.22) 0%, transparent 55%), linear-gradient(160deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)",
    glowCss: "rgba(148, 163, 184, 0.16)",
    captionBg: "rgba(15, 23, 42, 0.88)",
    captionText: "#f8fafc",
    captionBorder: "rgba(226, 232, 240, 0.16)",
    hudBg: "rgba(15, 23, 42, 0.9)",
    hudText: "#f8fafc",
    hudBorder: "rgba(148, 163, 184, 0.28)",
    rippleColor: "rgba(96, 165, 250, 0.9)",
  },
  "minimal-light": {
    id: "minimal-light",
    backgroundCss:
      "radial-gradient(circle at 18% 14%, rgba(99, 102, 241, 0.14) 0%, transparent 48%), radial-gradient(circle at 82% 85%, rgba(14, 165, 233, 0.14) 0%, transparent 50%), linear-gradient(145deg, #f8fafc 0%, #eef2ff 52%, #e2e8f0 100%)",
    glowCss: "rgba(99, 102, 241, 0.1)",
    captionBg: "rgba(15, 23, 42, 0.88)",
    captionText: "#ffffff",
    captionBorder: "rgba(15, 23, 42, 0.15)",
    hudBg: "rgba(15, 23, 42, 0.88)",
    hudText: "#f8fafc",
    hudBorder: "rgba(15, 23, 42, 0.2)",
    rippleColor: "rgba(79, 70, 229, 0.85)",
  },
};

export function getThemePalette(theme: StudioTheme): ThemePalette {
  return STUDIO_THEMES[theme] ?? STUDIO_THEMES["studio-dark"]!;
}
