import { CliArgError } from "./exit-codes.js";

export type LaunchProfileName = "product-hunt" | "x-launch" | "readme-gif" | "mobile-reel";

export interface LaunchProfileDefaults {
  name: LaunchProfileName;
  description: string;
  preset: "16:9" | "1:1" | "9:16" | "gif";
  style: "studio" | "launch";
  pacing: "demo" | "launch";
  theme:
    | "studio-dark"
    | "aurora"
    | "sunset"
    | "slate"
    | "minimal-light"
    | "apple-clean"
    | "pastel-aurora"
    | "violet-glow";
  windowFrame: "macos-dark" | "macos-light" | "minimal" | "none" | "iphone-dark" | "iphone-light";
  audio: "sfx" | "off" | "tts";
  bgm: "off" | "auto";
  camera3d: boolean;
  spotlight: boolean;
}

export const LAUNCH_PROFILES: Record<LaunchProfileName, LaunchProfileDefaults> = {
  "product-hunt": {
    name: "product-hunt",
    description: "Bright 16:9 Apple-keynote launch trailer with 3D tilt, spotlight & auto BGM",
    preset: "16:9",
    style: "launch",
    pacing: "launch",
    theme: "apple-clean",
    windowFrame: "macos-light",
    audio: "sfx",
    bgm: "auto",
    camera3d: true,
    spotlight: true,
  },
  "x-launch": {
    name: "x-launch",
    description: "High-contrast 1:1 square social feed launch clip with pastel-aurora backdrop",
    preset: "1:1",
    style: "launch",
    pacing: "launch",
    theme: "pastel-aurora",
    windowFrame: "macos-light",
    audio: "sfx",
    bgm: "auto",
    camera3d: true,
    spotlight: true,
  },
  "readme-gif": {
    name: "readme-gif",
    description: "Crisp 2-pass palette README hero GIF with dark studio chrome & zero audio overhead",
    preset: "gif",
    style: "studio",
    pacing: "launch",
    theme: "aurora",
    windowFrame: "macos-dark",
    audio: "off",
    bgm: "off",
    camera3d: true,
    spotlight: true,
  },
  "mobile-reel": {
    name: "mobile-reel",
    description: "Vertical 9:16 launch reel framed in brushed-titanium iPhone 16 Pro chrome",
    preset: "9:16",
    style: "launch",
    pacing: "launch",
    theme: "violet-glow",
    windowFrame: "iphone-dark",
    audio: "sfx",
    bgm: "auto",
    camera3d: true,
    spotlight: true,
  },
};

export const LAUNCH_PROFILE_NAMES = Object.keys(LAUNCH_PROFILES) as LaunchProfileName[];

export function resolveLaunchProfile(raw: string): LaunchProfileDefaults {
  const key = raw.trim().toLowerCase() as LaunchProfileName;
  const found = LAUNCH_PROFILES[key];
  if (!found) {
    throw new CliArgError(
      `Invalid --profile "${raw}". Expected one of: ${LAUNCH_PROFILE_NAMES.join(" | ")}.`,
    );
  }
  return found;
}
