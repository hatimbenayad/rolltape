import type { SceneTransition } from "../schema/index.js";

export interface Point2D {
  x: number;
  y: number;
}

export interface CursorRippleState {
  x: number;
  y: number;
  normX: number;
  normY: number;
  progress: number;
  radiusPx: number;
  opacity: number;
}

export interface CursorFrameState {
  x: number;
  y: number;
  normX: number;
  normY: number;
  visible: boolean;
  scale: number;
  tiltDeg: number;
  clicking: boolean;
  ripples: CursorRippleState[];
}

export interface CameraFrameState {
  scale: number;
  focusX: number;
  focusY: number;
  translateXRatio: number;
  translateYRatio: number;
  zoomVelocity: number;
}

export interface Camera3DFrameState {
  enabled: boolean;
  perspectivePx: number;
  rotateXDeg: number;
  rotateYDeg: number;
  rotateZDeg: number;
  sheenPos: number;
}

export interface SpotlightFrameState {
  active: boolean;
  opacity: number;
  normBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  borderRadiusPx: number;
}

export interface TransitionFrameState {
  active: boolean;
  kind: SceneTransition;
  offsetXRatio: number;
  offsetYRatio: number;
  blurPx: number;
  scale: number;
  opacity: number;
}

export interface TransitionImpulse {
  tMs: number;
  frame: number;
  kind: Exclude<SceneTransition, "none">;
}

export interface KeystrokeHudState {
  visible: boolean;
  label: string;
  isShortcut: boolean;
  opacity: number;
}

export interface CaptionFrameState {
  visible: boolean;
  sceneId: string;
  text: string;
  opacity: number;
  translateYPx: number;
}

export interface ZoomImpulse {
  tMs: number;
  frame: number;
  direction: "in" | "out";
  magnitude: number;
}

export interface MotionFrame {
  frame: number;
  tMs: number;
  cursor: CursorFrameState;
  camera: CameraFrameState;
  keystrokeHud: KeystrokeHudState;
  caption: CaptionFrameState;
}

export interface MotionTimeline {
  fps: number;
  totalFrames: number;
  durationMs: number;
  viewportWidth: number;
  viewportHeight: number;
  frames: MotionFrame[];
  zoomImpulses: ZoomImpulse[];
}
