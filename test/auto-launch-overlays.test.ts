import { describe, expect, it } from "vitest";
import {
  buildDeterministicPlan,
  extractAppName,
  isCookieConsentLabel,
  scoreElement,
} from "../src/discover/index.js";
import type { DiscoveryResult } from "../src/discover/types.js";

describe("U39 Cookie-Banner Guard & Auto-Extracted Launch Overlays", () => {
  it("detects and excludes cookie-consent buttons from storyboards", () => {
    expect(isCookieConsentLabel("Opt out")).toBe(true);
    expect(isCookieConsentLabel("Privacy settings")).toBe(true);
    expect(isCookieConsentLabel("Accept")).toBe(true);
    expect(isCookieConsentLabel("Start your project")).toBe(false);

    const optOut = scoreElement({
      selector: "#cookie-opt-out",
      tag: "button",
      role: "button",
      label: "Opt out",
      boundingBox: { x: 800, y: 800, width: 100, height: 36 },
      inViewport: true,
      hasTestId: false,
      hasId: true,
      isPrimaryStyled: false,
      inNav: false,
    });

    const heroCta = scoreElement({
      selector: "#start-project",
      tag: "a",
      role: "link",
      label: "Start your project",
      boundingBox: { x: 400, y: 300, width: 160, height: 42 },
      inViewport: true,
      hasTestId: false,
      hasId: true,
      isPrimaryStyled: true,
      inNav: false,
    });

    expect(optOut.salience).toBeLessThan(heroCta.salience);

    const discovery: DiscoveryResult = {
      url: "https://supabase.com",
      title: "Supabase | The Postgres Development Platform",
      description: "Build in a weekend. Scale to millions.",
      headings: ["Postgres Database", "Authentication", "Edge Functions"],
      elements: [optOut, heroCta],
      projectContext: { name: "rolltape" }, // local cwd repo should NOT override external URL title!
      pageHeight: 2400,
      viewportWidth: 1440,
      viewportHeight: 900,
    };

    expect(extractAppName(discovery)).toBe("Supabase");

    const plan = buildDeterministicPlan(discovery, { style: "launch" });
    const allSelectors = plan.scenes.flatMap((s) =>
      s.steps.map((step) => ("selector" in step ? step.selector : undefined)).filter(Boolean),
    );
    expect(allSelectors).toContain("#start-project");
    expect(allSelectors).not.toContain("#cookie-opt-out");

    // Auto-populated floating overlays + tilted-bleed establishing shot
    expect(plan.scenes[0]?.overlays?.length).toBeGreaterThanOrEqual(2);
    expect(plan.scenes[1]?.layout).toBe("tilted-bleed");
    expect(plan.scenes[plan.scenes.length - 1]?.overlays?.length).toBeGreaterThanOrEqual(2);
  });
});
