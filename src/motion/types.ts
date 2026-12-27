import type {
  SceneKind,
  SceneLayout,
  SceneOverlay,
  SceneTransition,
  StatBlock,
  TitleAnimation,
  ToggleHero,
} from "../schema/index.js";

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

export interface TitleImpulse {
  tMs: number;
  frame: number;
  sceneId: string;
  kind: "title" | "outro";
}

export interface InteractionImpulse {
  tMs: number;
  frame: number;
  sceneId: string;
  kind: "click" | "toggle" | "stat-pop";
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

export interface TimelineSceneSegment {
  id: string;
  kind: SceneKind;
  layout: SceneLayout;
  transition: SceneTransition;
  title: string;
  headline?: string;
  accentWord?: string;
  subtitle?: string;
  ctaLabel?: string;
  titleAnimation?: TitleAnimation;
  caption?: string;
  narration?: string;
  overlays?: SceneOverlay[];
  stat?: StatBlock;
  toggleHero?: ToggleHero;
  outStartMs: number;
  outEndMs: number;
  outStartFrame: number;
  outDurationFrames: number;
  videoStartMs: number | null;
  videoEndMs: number | null;
}

export interface SceneFrameMeta {
  id: string;
  kind: SceneKind;
  layout: SceneLayout;
  title: string;
  headline?: string;
  accentWord?: string;
  subtitle?: string;
  ctaLabel?: string;
  titleAnimation?: TitleAnimation;
  overlays?: SceneOverlay[];
  stat?: StatBlock;
  toggleHero?: ToggleHero;
  progress: number;
  elapsedMs: number;
}

export interface MotionFrame {
  frame: number;
  tMs: number;
  videoTimeMs: number | null;
  scene: SceneFrameMeta;
  cursor: CursorFrameState;
  camera: CameraFrameState;
  camera3d: Camera3DFrameState;
  spotlight: SpotlightFrameState;
  transition: TransitionFrameState;
  keystrokeHud: KeystrokeHudState;
  caption: CaptionFrameState;
}

export interface MotionTimeline {
  fps: number;
  totalFrames: number;
  durationMs: number;
  viewportWidth: number;
  viewportHeight: number;
  segments: TimelineSceneSegment[];
  frames: MotionFrame[];
  zoomImpulses: ZoomImpulse[];
  transitionImpulses: TransitionImpulse[];
  titleImpulses: TitleImpulse[];
  interactionImpulses: InteractionImpulse[];
}
