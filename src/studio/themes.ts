import type { StudioTheme } from "../schema/index.js";

export interface ThemePalette {
  id: StudioTheme;
  isLight: boolean;
  backgroundCss: string;
  glowCss: string;
  textPrimary: string;
  textMuted: string;
  accentColor: string;
  accentGradient: string;
  orbColors: readonly [string, string, string];
  lightCurtain?: boolean;
  captionBg: string;
  captionText: string;
  captionBorder: string;
  hudBg: string;
  hudText: string;
  hudBorder: string;
  rippleColor: string;
}

export const STUDIO_THEMES: Record<StudioTheme, ThemePalette> = {
  "studio-dark": {
    id: "studio-dark",
    isLight: false,
    backgroundCss:
      "linear-gradient(135deg, #070913 0%, #0f172a 52%, #111827 100%)",
    glowCss: "rgba(99, 102, 241, 0.2)",
    textPrimary: "#f8fafc",
    textMuted: "#94a3b8",
    accentColor: "#818cf8",
    accentGradient: "linear-gradient(135deg, #818cf8 0%, #38bdf8 100%)",
    orbColors: [
      "rgba(99, 102, 241, 0.34)",
      "rgba(56, 189, 248, 0.24)",
      "rgba(139, 92, 246, 0.2)",
    ],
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
    isLight: false,
    backgroundCss:
      "linear-gradient(145deg, #04131c 0%, #0b1b2b 55%, #161032 100%)",
    glowCss: "rgba(45, 212, 191, 0.22)",
    textPrimary: "#f0fdfa",
    textMuted: "#99f6e4",
    accentColor: "#2dd4bf",
    accentGradient: "linear-gradient(135deg, #34d399 0%, #38bdf8 100%)",
    orbColors: [
      "rgba(16, 185, 129, 0.4)",
      "rgba(56, 189, 248, 0.36)",
      "rgba(139, 92, 246, 0.38)",
    ],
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
    isLight: false,
    backgroundCss:
      "linear-gradient(135deg, #1f1024 0%, #3b1332 48%, #1e1036 100%)",
    glowCss: "rgba(251, 113, 133, 0.22)",
    textPrimary: "#fff7ed",
    textMuted: "#fecdd3",
    accentColor: "#fb923c",
    accentGradient: "linear-gradient(135deg, #fb923c 0%, #f43f5e 100%)",
    orbColors: [
      "rgba(251, 146, 60, 0.44)",
      "rgba(244, 63, 94, 0.42)",
      "rgba(168, 85, 247, 0.38)",
    ],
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
    isLight: false,
    backgroundCss:
      "linear-gradient(160deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)",
    glowCss: "rgba(148, 163, 184, 0.16)",
    textPrimary: "#f8fafc",
    textMuted: "#94a3b8",
    accentColor: "#60a5fa",
    accentGradient: "linear-gradient(135deg, #60a5fa 0%, #93c5fd 100%)",
    orbColors: [
      "rgba(148, 163, 184, 0.22)",
      "rgba(96, 165, 250, 0.2)",
      "rgba(71, 85, 105, 0.24)",
    ],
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
    isLight: true,
    backgroundCss:
      "linear-gradient(145deg, #f8fafc 0%, #eef2ff 52%, #e2e8f0 100%)",
    glowCss: "rgba(99, 102, 241, 0.12)",
    textPrimary: "#0f172a",
    textMuted: "#475569",
    accentColor: "#4f46e5",
    accentGradient: "linear-gradient(135deg, #4f46e5 0%, #0ea5e9 100%)",
    orbColors: [
      "rgba(99, 102, 241, 0.14)",
      "rgba(14, 165, 233, 0.14)",
      "rgba(168, 85, 247, 0.1)",
    ],
    captionBg: "rgba(15, 23, 42, 0.88)",
    captionText: "#ffffff",
    captionBorder: "rgba(15, 23, 42, 0.15)",
    hudBg: "rgba(15, 23, 42, 0.88)",
    hudText: "#f8fafc",
    hudBorder: "rgba(15, 23, 42, 0.2)",
    rippleColor: "rgba(79, 70, 229, 0.85)",
  },
  "apple-clean": {
    id: "apple-clean",
    isLight: true,
    backgroundCss:
      "linear-gradient(180deg, #ffffff 0%, #f5f7fc 55%, #eef2fb 100%)",
    glowCss: "rgba(37, 99, 235, 0.14)",
    textPrimary: "#0b0f19",
    textMuted: "#64748b",
    accentColor: "#2563eb",
    accentGradient: "linear-gradient(135deg, #2563eb 0%, #38bdf8 100%)",
    orbColors: [
      "rgba(59, 130, 246, 0.18)",
      "rgba(147, 197, 253, 0.24)",
      "rgba(99, 102, 241, 0.12)",
    ],
    lightCurtain: true,
    captionBg: "rgba(15, 23, 42, 0.88)",
    captionText: "#ffffff",
    captionBorder: "rgba(15, 23, 42, 0.12)",
    hudBg: "rgba(15, 23, 42, 0.9)",
    hudText: "#f8fafc",
    hudBorder: "rgba(37, 99, 235, 0.24)",
    rippleColor: "rgba(37, 99, 235, 0.9)",
  },
  "pastel-aurora": {
    id: "pastel-aurora",
    isLight: true,
    backgroundCss:
      "linear-gradient(135deg, #ffffff 0%, #fdf4ff 48%, #f0f9ff 100%)",
    glowCss: "rgba(192, 132, 252, 0.2)",
    textPrimary: "#111827",
    textMuted: "#6b7280",
    accentColor: "#9333ea",
    accentGradient: "linear-gradient(135deg, #ec4899 0%, #8b5cf6 52%, #38bdf8 100%)",
    orbColors: [
      "rgba(244, 114, 182, 0.28)",
      "rgba(167, 139, 250, 0.3)",
      "rgba(56, 189, 248, 0.26)",
    ],
    lightCurtain: true,
    captionBg: "rgba(17, 24, 39, 0.86)",
    captionText: "#ffffff",
    captionBorder: "rgba(255, 255, 255, 0.18)",
    hudBg: "rgba(17, 24, 39, 0.88)",
    hudText: "#ffffff",
    hudBorder: "rgba(192, 132, 252, 0.3)",
    rippleColor: "rgba(147, 51, 234, 0.88)",
  },
  "violet-glow": {
    id: "violet-glow",
    isLight: true,
    backgroundCss:
      "linear-gradient(160deg, #faf7ff 0%, #f3ecff 50%, #ebe5ff 100%)",
    glowCss: "rgba(124, 58, 237, 0.24)",
    textPrimary: "#1e1038",
    textMuted: "#6d5b8c",
    accentColor: "#7c3aed",
    accentGradient: "linear-gradient(135deg, #7c3aed 0%, #c084fc 100%)",
    orbColors: [
      "rgba(139, 92, 246, 0.34)",
      "rgba(192, 132, 252, 0.28)",
      "rgba(99, 102, 241, 0.24)",
    ],
    captionBg: "rgba(30, 16, 56, 0.88)",
    captionText: "#faf5ff",
    captionBorder: "rgba(196, 181, 253, 0.28)",
    hudBg: "rgba(30, 16, 56, 0.9)",
    hudText: "#faf5ff",
    hudBorder: "rgba(167, 139, 250, 0.32)",
    rippleColor: "rgba(124, 58, 237, 0.92)",
  },
};

export function getThemePalette(theme: StudioTheme): ThemePalette {
  return STUDIO_THEMES[theme] ?? STUDIO_THEMES["studio-dark"];
}
