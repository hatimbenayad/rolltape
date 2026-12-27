import {
  DEFAULT_VIEWPORT,
  SCHEMA_VERSION,
  parsePlan,
} from "../schema/index.js";
import type {
  PlanScene,
  PlanStep,
  RenderPacing,
  RenderStyle,
  RollTapePlan,
  SceneOverlay,
  SceneTransition,
} from "../schema/index.js";
import type {
  DiscoveredElement,
  DiscoveryResult,
  ElementCategory,
} from "./types.js";

const DESTRUCTIVE_PATTERN =
  /\b(delete|remove|destroy|drop|purge|wipe|reset|revoke|logout|log out|sign out|cancel subscription|close account|deactivate)\b/i;

const COOKIE_CONSENT_PATTERN =
  /\b(opt out|privacy settings|cookie settings|cookie preferences|manage cookies|accept all|accept cookies|reject all|decline cookies|cookie policy)\b/i;

const COOKIE_EXACT_LABELS = new Set(["accept", "decline", "reject", "got it", "i agree"]);

const POSITIVE_CTA_PATTERN =
  /\b(new|create|add|start|try|run|launch|explore|demo|search|filter|generate|build|open|compose|send|save|preview)\b/i;

export interface RawDomCandidate {
  selector: string;
  tag: string;
  role: string;
  label: string;
  boundingBox: { x: number; y: number; width: number; height: number };
  inViewport: boolean;
  hasTestId: boolean;
  hasId: boolean;
  isPrimaryStyled: boolean;
  inNav: boolean;
  inputType?: string;
  placeholder?: string;
}

export function isDestructiveLabel(label: string): boolean {
  return DESTRUCTIVE_PATTERN.test(label);
}

export function isCookieConsentLabel(label: string): boolean {
  const normalized = label.trim().toLowerCase();
  return COOKIE_EXACT_LABELS.has(normalized) || COOKIE_CONSENT_PATTERN.test(label);
}

export function classifyElement(candidate: RawDomCandidate): ElementCategory {
  const tag = candidate.tag.toLowerCase();
  const role = candidate.role.toLowerCase();

  if (tag === "input" || tag === "textarea" || tag === "select" || role === "textbox" || role === "searchbox") {
    if (candidate.inputType === "checkbox" || candidate.inputType === "radio") {
      return "toggle";
    }
    return "input";
  }
  if (role === "tab") {
    return "tab";
  }
  if (role === "switch" || role === "checkbox") {
    return "toggle";
  }
  if (candidate.inNav && (tag === "a" || role === "link" || tag === "button")) {
    return "nav";
  }
  if (
    tag === "button" ||
    role === "button" ||
    candidate.isPrimaryStyled ||
    POSITIVE_CTA_PATTERN.test(candidate.label)
  ) {
    return "cta";
  }
  if (tag === "a" || role === "link") {
    return "link";
  }
  return "other";
}

const CATEGORY_BASE_SCORE: Record<ElementCategory, number> = {
  cta: 54,
  tab: 48,
  input: 46,
  nav: 38,
  toggle: 36,
  link: 28,
  other: 18,
};

export function scoreElement(candidate: RawDomCandidate): DiscoveredElement {
  const category = classifyElement(candidate);
  const destructive = isDestructiveLabel(candidate.label);
  const cookieBanner = isCookieConsentLabel(candidate.label);

  let score = CATEGORY_BASE_SCORE[category];
  if (candidate.inViewport) score += 16;
  if (candidate.hasTestId) score += 12;
  else if (candidate.hasId) score += 6;
  if (candidate.isPrimaryStyled) score += 10;
  if (POSITIVE_CTA_PATTERN.test(candidate.label)) score += 10;
  if (candidate.label.length >= 2 && candidate.label.length <= 36) score += 5;
  if (destructive) score = Math.max(0, score - 80);
  if (cookieBanner) score = Math.max(0, score - 75);

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));

  return {
    selector: candidate.selector,
    tag: candidate.tag.toLowerCase(),
    role: candidate.role.toLowerCase(),
    label: candidate.label,
    category,
    boundingBox: candidate.boundingBox,
    inViewport: candidate.inViewport,
    salience: clampedScore,
    inputType: candidate.inputType,
    placeholder: candidate.placeholder,
    isDestructive: destructive,
  };
}

export function synthesizeInputText(element: DiscoveredElement, goal?: string): string {
  const hint = `${element.placeholder ?? ""} ${element.label}`.toLowerCase();
  if (element.inputType === "email" || hint.includes("email")) {
    return "alex@rolltape.dev";
  }
  if (hint.includes("search") || hint.includes("filter") || hint.includes("find")) {
    return "release";
  }
  if (hint.includes("url") || hint.includes("link") || hint.includes("http")) {
    return "http://localhost:3000";
  }
  if (hint.includes("task") || hint.includes("todo") || hint.includes("title") || hint.includes("issue")) {
    return "Ship 60fps product demo";
  }
  if (goal && goal.trim().length > 0 && goal.trim().length <= 40) {
    return goal.trim();
  }
  return "Launch v0.1";
}

function buildIntroCaption(discovery: DiscoveryResult): string {
  const name = discovery.title || discovery.projectContext?.name || "Your App";
  const tagline =
    discovery.description ||
    discovery.projectContext?.description ||
    discovery.projectContext?.readmeSummary ||
    discovery.headings[0];

  if (tagline && tagline.toLowerCase() !== name.toLowerCase()) {
    const shortTagline = tagline.length > 90 ? `${tagline.slice(0, 87).trimEnd()}...` : tagline;
    return `${name} — ${shortTagline}`;
  }
  return `Meet ${name}`;
}

function isLocalUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

export function extractAppName(discovery: DiscoveryResult): string {
  const preferTitle = !isLocalUrl(discovery.url);
  const raw = preferTitle
    ? discovery.title || discovery.projectContext?.name || "Your App"
    : discovery.projectContext?.name || discovery.title || "Your App";
  const split = raw.split(/\s+[—–|\-:]\s+/)[0]?.trim();
  if (split && split.length >= 2 && split.length <= 32) {
    return split;
  }
  return raw.slice(0, 32).trim() || "Your App";
}

function extractLaunchFeatureLabels(
  discovery: DiscoveryResult,
  safeElements: readonly DiscoveredElement[],
): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  const pushClean = (raw: string) => {
    const cleaned = raw.replace(/\s+/g, " ").trim();
    if (cleaned.length < 3 || cleaned.length > 26) return;
    if (isCookieConsentLabel(cleaned) || isDestructiveLabel(cleaned)) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    labels.push(cleaned);
  };

  for (const h of discovery.headings) pushClean(h);
  for (const el of safeElements) pushClean(el.label);
  return labels.slice(0, 6);
}

function extractShortTagline(discovery: DiscoveryResult): string | undefined {
  const raw =
    discovery.description ||
    discovery.projectContext?.description ||
    discovery.projectContext?.readmeSummary ||
    discovery.headings[0];
  if (!raw) return undefined;
  return raw.length > 84 ? `${raw.slice(0, 81).trimEnd()}...` : raw;
}

export interface BuildPlanOptions {
  maxScenes?: number;
  goal?: string;
  style?: RenderStyle;
  pacing?: RenderPacing;
}

export interface PacingProfile {
  pacing: RenderPacing;
  introWaitMs: number;
  hoverDurationMs: number;
  clickSettleMs: number;
  inputClickSettleMs: number;
  typeDelayMs: number;
  typeSettleMs: number;
  pressSettleMs: number;
  exploreSettleMs: number;
  scrollSettleMs: number;
  ctaZoom: number;
  inputZoom: number;
  exploreZoom: number;
  spotlightHero: boolean;
  transitions: readonly [SceneTransition, SceneTransition, SceneTransition];
}

export const PACING_PROFILES: Record<RenderPacing, PacingProfile> = {
  demo: {
    pacing: "demo",
    introWaitMs: 750,
    hoverDurationMs: 420,
    clickSettleMs: 450,
    inputClickSettleMs: 250,
    typeDelayMs: 45,
    typeSettleMs: 350,
    pressSettleMs: 500,
    exploreSettleMs: 500,
    scrollSettleMs: 550,
    ctaZoom: 1.6,
    inputZoom: 1.7,
    exploreZoom: 1.55,
    spotlightHero: false,
    transitions: ["none", "none", "none"],
  },
  launch: {
    pacing: "launch",
    introWaitMs: 360,
    hoverDurationMs: 240,
    clickSettleMs: 280,
    inputClickSettleMs: 160,
    typeDelayMs: 26,
    typeSettleMs: 220,
    pressSettleMs: 320,
    exploreSettleMs: 300,
    scrollSettleMs: 320,
    ctaZoom: 2.25,
    inputZoom: 2.45,
    exploreZoom: 1.85,
    spotlightHero: true,
    transitions: ["blur-zoom", "whip-left", "whip-up"],
  },
};

export function getPacingProfile(pacing: RenderPacing): PacingProfile {
  return PACING_PROFILES[pacing];
}

export function buildDeterministicPlan(
  discovery: DiscoveryResult,
  options: BuildPlanOptions = {},
): RollTapePlan {
  const style: RenderStyle = options.style ?? "studio";
  const isLaunch = style === "launch";
  const effectivePacing: RenderPacing = options.pacing ?? (isLaunch ? "launch" : "demo");
  const pace = getPacingProfile(effectivePacing);
  const maxRecordingScenes = Math.max(1, Math.min(6, options.maxScenes ?? (isLaunch ? 3 : 4)));
  const safeElements = discovery.elements
    .filter((el) => !el.isDestructive && !isCookieConsentLabel(el.label) && el.salience > 0)
    .sort((a, b) => b.salience - a.salience || a.selector.localeCompare(b.selector));

  const featureLabels = extractLaunchFeatureLabels(discovery, safeElements);

  const usedSelectors = new Set<string>();
  const pickNext = (predicate: (el: DiscoveredElement) => boolean): DiscoveredElement | undefined => {
    const found = safeElements.find((el) => !usedSelectors.has(el.selector) && predicate(el));
    if (found) {
      usedSelectors.add(found.selector);
    }
    return found;
  };

  const recordingScenes: PlanScene[] = [];

  // Scene 1: Establishing overview
  const introSteps: PlanStep[] = [{ action: "wait", ms: pace.introWaitMs }];
  const heroHover = safeElements.find((el) => el.inViewport && (el.category === "cta" || el.category === "tab"));
  if (heroHover) {
    introSteps.push({
      action: "hover",
      selector: heroHover.selector,
      label: heroHover.label,
      durationMs: pace.hoverDurationMs,
    });
  }

  const appName = extractAppName(discovery);
  const tagline = extractShortTagline(discovery);

  const overviewOverlays: SceneOverlay[] | undefined = isLaunch
    ? [
        ...(featureLabels[0]
          ? [
              {
                type: "badge" as const,
                label: featureLabels[0],
                xPct: 84,
                yPct: 16,
                rotateDeg: 6,
                delayMs: 180,
                accent: "primary" as const,
              },
            ]
          : []),
        {
          type: "sparkle" as const,
          label: "sparkle",
          xPct: 11,
          yPct: 82,
          rotateDeg: 0,
          delayMs: 260,
          accent: "primary" as const,
        },
      ]
    : undefined;

  recordingScenes.push({
    id: "scene-1-overview",
    kind: "recording",
    layout: isLaunch ? "tilted-bleed" : "center",
    transition: pace.transitions[0],
    title: "Overview",
    headline: isLaunch ? `Meet ${appName}` : undefined,
    accentWord: isLaunch ? appName : undefined,
    caption: buildIntroCaption(discovery),
    narration: buildIntroCaption(discovery),
    overlays: overviewOverlays,
    camera: { defaultZoom: 1.0, focusZoom: isLaunch ? 1.65 : 1.45 },
    steps: introSteps,
  });

  // Scene 2: Primary interaction (input or top CTA)
  if (recordingScenes.length < maxRecordingScenes) {
    const primaryInput = pickNext((el) => el.category === "input" && el.inViewport);
    const primaryCta = pickNext((el) => el.category === "cta" || el.category === "tab");

    const interactSteps: PlanStep[] = [];
    let interactTitle = "Core Workflow";
    let interactCaption = "Interact seamlessly with key controls.";

    if (primaryCta) {
      interactSteps.push({
        action: "click",
        selector: primaryCta.selector,
        label: primaryCta.label,
        zoom: pace.ctaZoom,
        spotlight: pace.spotlightHero ? true : undefined,
        settleMs: pace.clickSettleMs,
      });
      interactTitle = primaryCta.label;
      interactCaption = `Jump right into ${primaryCta.label}.`;
    }

    if (primaryInput) {
      const sampleText = synthesizeInputText(primaryInput, options.goal);
      interactSteps.push({
        action: "click",
        selector: primaryInput.selector,
        label: primaryInput.label,
        zoom: pace.inputZoom,
        spotlight: pace.spotlightHero ? true : undefined,
        settleMs: pace.inputClickSettleMs,
      });
      interactSteps.push({
        action: "type",
        selector: primaryInput.selector,
        text: sampleText,
        delayMs: pace.typeDelayMs,
        clear: false,
        zoom: pace.inputZoom,
        spotlight: pace.spotlightHero ? true : undefined,
        settleMs: pace.typeSettleMs,
      });
      interactSteps.push({
        action: "press",
        key: "Enter",
        modifiers: [],
        settleMs: pace.pressSettleMs,
      });
      if (!primaryCta) {
        interactTitle = primaryInput.label || "Quick Input";
        interactCaption = `Instant keyboard-first ${primaryInput.label.toLowerCase() || "workflow"}.`;
      }
    }

    if (interactSteps.length > 0) {
      recordingScenes.push({
        id: "scene-2-workflow",
        kind: "recording",
        layout: isLaunch ? "headline-top" : "center",
        transition: pace.transitions[1],
        title: interactTitle,
        headline: isLaunch ? `Instant ${interactTitle}` : undefined,
        accentWord: isLaunch ? interactTitle : undefined,
        caption: interactCaption,
        narration: interactCaption,
        camera: { defaultZoom: 1.0, focusZoom: pace.ctaZoom },
        steps: interactSteps,
      });
    }
  }

  // Scene 3: Explore secondary view / tab / toggle / scroll
  let didScroll = false;
  if (recordingScenes.length < maxRecordingScenes) {
    const secondary = pickNext(
      (el) => el.category === "tab" || el.category === "nav" || el.category === "toggle" || el.category === "cta",
    );
    const exploreSteps: PlanStep[] = [];
    let exploreTitle = "Explore";
    let exploreCaption = "Explore views and live updates in real time.";

    if (secondary) {
      exploreSteps.push({
        action: "click",
        selector: secondary.selector,
        label: secondary.label,
        zoom: pace.exploreZoom,
        spotlight: pace.spotlightHero ? true : undefined,
        settleMs: pace.exploreSettleMs,
      });
      exploreTitle = secondary.label;
      exploreCaption = `Switch cleanly to ${secondary.label}.`;
    }

    if (discovery.pageHeight > discovery.viewportHeight * 1.15) {
      const scrollDelta = Math.min(480, Math.round(discovery.pageHeight - discovery.viewportHeight));
      exploreSteps.push({
        action: "scroll",
        deltaX: 0,
        deltaY: scrollDelta,
        smooth: true,
        settleMs: pace.scrollSettleMs,
      });
      didScroll = true;
    }

    if (exploreSteps.length > 0) {
      recordingScenes.push({
        id: "scene-3-explore",
        kind: "recording",
        layout: isLaunch ? "split-left" : "center",
        transition: pace.transitions[2],
        title: exploreTitle,
        headline: isLaunch ? `Live ${exploreTitle}` : undefined,
        accentWord: isLaunch ? exploreTitle : undefined,
        caption: exploreCaption,
        narration: exploreCaption,
        camera: { defaultZoom: 1.0, focusZoom: pace.exploreZoom },
        steps: exploreSteps,
      });
    }
  }

  // Studio-style outro settle (launch style uses kinetic CTA outro card instead)
  if (!isLaunch && recordingScenes.length < maxRecordingScenes && (didScroll || recordingScenes.length >= 2)) {
    const outroSteps: PlanStep[] = [];
    if (didScroll) {
      outroSteps.push({
        action: "scroll",
        deltaX: 0,
        deltaY: -480,
        smooth: true,
        settleMs: 450,
      });
    }
    outroSteps.push({ action: "wait", ms: 750 });

    const appTitle = discovery.title || discovery.projectContext?.name || "your workspace";
    recordingScenes.push({
      id: "scene-4-outro",
      kind: "recording",
      layout: "center",
      transition: "none",
      title: "Ready to Ship",
      caption: `Built for speed — ${appTitle}.`,
      narration: `Built for speed with ${appTitle}.`,
      camera: { defaultZoom: 1.0, focusZoom: 1.0 },
      steps: outroSteps,
    });
  }

  const hookOverlays: SceneOverlay[] = [
    {
      type: "sparkle",
      label: "sparkle-1",
      xPct: 20,
      yPct: 30,
      rotateDeg: 0,
      delayMs: 120,
      accent: "primary",
    },
    ...(featureLabels[0]
      ? [
          {
            type: "pill" as const,
            label: featureLabels[0],
            xPct: 78,
            yPct: 26,
            rotateDeg: 5,
            delayMs: 240,
            accent: "primary" as const,
          },
        ]
      : []),
    ...(featureLabels[1]
      ? [
          {
            type: "badge" as const,
            label: featureLabels[1],
            xPct: 24,
            yPct: 74,
            rotateDeg: -6,
            delayMs: 360,
            accent: "success" as const,
          },
        ]
      : []),
  ];

  const outroOverlays: SceneOverlay[] = [
    {
      type: "sparkle",
      label: "sparkle-outro",
      xPct: 78,
      yPct: 26,
      rotateDeg: 0,
      delayMs: 120,
      accent: "primary",
    },
    {
      type: "toggle",
      label: `Ready for ${appName}`,
      xPct: 23,
      yPct: 78,
      rotateDeg: -4,
      delayMs: 220,
      accent: "success",
    },
  ];

  const scenes: PlanScene[] = isLaunch
    ? [
        {
          id: "scene-0-hook",
          kind: "title",
          layout: "center",
          transition: "none",
          title: `Introducing ${appName}`,
          headline: `Introducing ${appName}`,
          accentWord: appName,
          subtitle: tagline,
          titleAnimation: "caret-type",
          durationMs: 1800,
          overlays: hookOverlays,
          camera: { defaultZoom: 1.0, focusZoom: 1.0 },
          steps: [],
        },
        ...recordingScenes,
        {
          id: "scene-outro-cta",
          kind: "outro",
          layout: "center",
          transition: "fade",
          title: `Try ${appName}`,
          headline: `Built for speed with ${appName}`,
          accentWord: appName,
          subtitle: tagline,
          ctaLabel: `Launch ${appName}`,
          titleAnimation: "blur-reveal",
          durationMs: 2000,
          overlays: outroOverlays,
          camera: { defaultZoom: 1.0, focusZoom: 1.0 },
          steps: [],
        },
      ]
    : recordingScenes;

  return parsePlan({
    version: SCHEMA_VERSION,
    meta: {
      title: discovery.title || discovery.projectContext?.name || "Product Demo",
      url: discovery.url,
      generatedAt: new Date().toISOString(),
      planner: "deterministic",
    },
    viewport: {
      width: discovery.viewportWidth || DEFAULT_VIEWPORT.width,
      height: discovery.viewportHeight || DEFAULT_VIEWPORT.height,
      deviceScaleFactor: DEFAULT_VIEWPORT.deviceScaleFactor,
    },
    scenes,
  });
}
