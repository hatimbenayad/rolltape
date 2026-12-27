import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  DiscoveryError,
  buildDeterministicPlan,
  discoverApp,
  generatePlan,
  isDestructiveLabel,
  refinePlanWithLlm,
  scoreElement,
} from "../src/discover/index.js";
import type { DiscoveryResult } from "../src/discover/types.js";
import { safeParsePlan } from "../src/schema/index.js";

const FIXTURE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>PulseBoard — Release Tracker</title>
    <meta name="description" content="Ship releases faster with live workflow tracking." />
    <style>
      body { font-family: system-ui, sans-serif; margin: 0; padding: 32px; background: #0b0f19; color: #f8fafc; min-height: 1500px; }
      header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px; }
      nav button { margin-right: 12px; padding: 10px 16px; }
      .primary { background: #6366f1; color: white; border: 0; padding: 12px 20px; border-radius: 8px; }
      .danger { background: #ef4444; color: white; border: 0; padding: 12px 20px; border-radius: 8px; }
      input { padding: 10px 14px; width: 320px; border-radius: 6px; border: 1px solid #334155; }
      .hidden { display: none; }
    </style>
  </head>
  <body>
    <header>
      <h1>PulseBoard</h1>
      <nav>
        <button role="tab" data-testid="tab-board">Board</button>
        <button role="tab" data-testid="tab-analytics">Analytics</button>
      </nav>
    </header>
    <main>
      <input type="text" data-testid="task-input" placeholder="Add a new task title..." />
      <button class="primary" data-testid="new-task-btn">New Task</button>
      <button class="danger" data-testid="delete-all-btn">Delete Account</button>
      <button class="hidden" data-testid="hidden-btn">Should Ignore</button>
      <button disabled data-testid="disabled-btn">Disabled Action</button>
    </main>
  </body>
</html>`;

describe("U03 deterministic salience & storyboard builder", () => {
  it("flags destructive controls and penalizes them out of storyboards", () => {
    expect(isDestructiveLabel("Delete Account")).toBe(true);
    expect(isDestructiveLabel("Sign Out")).toBe(true);
    expect(isDestructiveLabel("New Task")).toBe(false);

    const safeCta = scoreElement({
      selector: '[data-testid="new-task-btn"]',
      tag: "button",
      role: "button",
      label: "New Task",
      boundingBox: { x: 100, y: 120, width: 120, height: 40 },
      inViewport: true,
      hasTestId: true,
      hasId: false,
      isPrimaryStyled: true,
      inNav: false,
    });

    const dangerBtn = scoreElement({
      selector: '[data-testid="delete-all-btn"]',
      tag: "button",
      role: "button",
      label: "Delete Account",
      boundingBox: { x: 240, y: 120, width: 140, height: 40 },
      inViewport: true,
      hasTestId: true,
      hasId: false,
      isPrimaryStyled: false,
      inNav: false,
    });

    expect(safeCta.salience).toBeGreaterThan(80);
    expect(dangerBtn.isDestructive).toBe(true);
    expect(dangerBtn.salience).toBeLessThan(safeCta.salience);

    const mockDiscovery: DiscoveryResult = {
      url: "http://localhost:3000",
      title: "PulseBoard",
      description: "Live release tracking",
      headings: ["PulseBoard"],
      elements: [dangerBtn, safeCta],
      pageHeight: 900,
      viewportWidth: 1440,
      viewportHeight: 900,
    };

    const plan = buildDeterministicPlan(mockDiscovery);
    expect(safeParsePlan(plan).success).toBe(true);
    const allSelectors = plan.scenes.flatMap((s) =>
      s.steps.map((step) => ("selector" in step ? step.selector : undefined)).filter(Boolean),
    );
    expect(allSelectors).toContain('[data-testid="new-task-btn"]');
    expect(allSelectors).not.toContain('[data-testid="delete-all-btn"]');
  });

  it("handles static pages with zero interactive elements cleanly", () => {
    const emptyDiscovery: DiscoveryResult = {
      url: "http://localhost:3000",
      title: "Static Docs",
      headings: ["Welcome"],
      elements: [],
      pageHeight: 1600,
      viewportWidth: 1440,
      viewportHeight: 900,
    };

    const plan = buildDeterministicPlan(emptyDiscovery);
    expect(safeParsePlan(plan).success).toBe(true);
    expect(plan.scenes.length).toBeGreaterThanOrEqual(2);
  });
});

describe("U03 opt-in LLM refiner", () => {
  const sampleDiscovery: DiscoveryResult = {
    url: "http://localhost:3000",
    title: "PulseBoard",
    headings: ["PulseBoard"],
    elements: [],
    pageHeight: 900,
    viewportWidth: 1440,
    viewportHeight: 900,
  };
  const baselinePlan = buildDeterministicPlan(sampleDiscovery);

  it("applies valid AI refinement and marks planner as ai-refined", async () => {
    const refinedPlan = {
      ...baselinePlan,
      scenes: baselinePlan.scenes.map((scene) => ({
        ...scene,
        caption: "Refined punchy demo caption",
      })),
    };

    const result = await refinePlanWithLlm(
      { discovery: sampleDiscovery, baselinePlan },
      async () => `\`\`\`json\n${JSON.stringify(refinedPlan)}\n\`\`\``,
    );

    expect(result.aiRefined).toBe(true);
    expect(result.plan.meta.planner).toBe("ai-refined");
    expect(result.plan.scenes[0]?.caption).toBe("Refined punchy demo caption");
  });

  it("falls back cleanly to deterministic plan on malformed or failing LLM output", async () => {
    const badJson = await refinePlanWithLlm(
      { discovery: sampleDiscovery, baselinePlan },
      async () => "not valid json at all",
    );
    expect(badJson.aiRefined).toBe(false);
    expect(badJson.plan).toEqual(baselinePlan);

    const networkErr = await refinePlanWithLlm(
      { discovery: sampleDiscovery, baselinePlan },
      async () => {
        throw new Error("Upstream 503");
      },
    );
    expect(networkErr.aiRefined).toBe(false);
    expect(networkErr.plan).toEqual(baselinePlan);
  });
});

describe("U03 Playwright live localhost discovery & planner integration", () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = http.createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(FIXTURE_HTML);
    });
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("discovers visible elements, skips hidden/disabled, and generates a valid multi-scene plan", async () => {
    const discovery = await discoverApp({ url: baseUrl });
    expect(discovery.title).toContain("PulseBoard");
    expect(discovery.pageHeight).toBeGreaterThanOrEqual(1500);

    const selectors = discovery.elements.map((e) => e.selector);
    expect(selectors).toContain('[data-testid="new-task-btn"]');
    expect(selectors).toContain('[data-testid="task-input"]');
    expect(selectors).not.toContain('[data-testid="hidden-btn"]');
    expect(selectors).not.toContain('[data-testid="disabled-btn"]');

    const generated = await generatePlan({ url: baseUrl, useAi: false });
    expect(generated.aiRefined).toBe(false);
    expect(safeParsePlan(generated.plan).success).toBe(true);
    expect(generated.plan.scenes.length).toBeGreaterThanOrEqual(3);

    const planSelectors = generated.plan.scenes.flatMap((scene) =>
      scene.steps.map((step) => ("selector" in step ? step.selector : undefined)).filter(Boolean),
    );
    expect(planSelectors).toContain('[data-testid="new-task-btn"]');
    expect(planSelectors).toContain('[data-testid="task-input"]');
    expect(planSelectors).not.toContain('[data-testid="delete-all-btn"]');
  }, 30_000);

  it("throws typed DiscoveryError for invalid URLs", async () => {
    await expect(discoverApp({ url: "ftp://invalid.example" })).rejects.toThrow(DiscoveryError);
  });
});

describe("U16 Launch storyboarder (auto-hook, layouts & CTA outro)", () => {
  it("wraps discovered recording scenes with hook title, varied layouts, and CTA outro in launch style", () => {
    const discovery: DiscoveryResult = {
      url: "http://localhost:3000",
      title: "PulseBoard — Release Workspace",
      description: "Ship 60fps product demos straight from localhost.",
      headings: ["Release Sprint"],
      elements: [
        scoreElement({
          selector: '[data-testid="new-task-btn"]',
          tag: "button",
          role: "button",
          label: "New Task",
          boundingBox: { x: 800, y: 260, width: 120, height: 42 },
          inViewport: true,
          hasTestId: true,
          hasId: false,
          isPrimaryStyled: true,
          inNav: false,
        }),
        scoreElement({
          selector: '[data-testid="tab-analytics"]',
          tag: "button",
          role: "tab",
          label: "Analytics",
          boundingBox: { x: 460, y: 40, width: 100, height: 34 },
          inViewport: true,
          hasTestId: true,
          hasId: false,
          isPrimaryStyled: false,
          inNav: true,
        }),
      ],
      pageHeight: 900,
      viewportWidth: 1440,
      viewportHeight: 900,
    };

    const launchPlan = buildDeterministicPlan(discovery, { style: "launch" });
    expect(safeParsePlan(launchPlan).success).toBe(true);
    expect(launchPlan.scenes[0]).toMatchObject({
      kind: "title",
      headline: "Introducing PulseBoard",
      accentWord: "PulseBoard",
      titleAnimation: "caret-type",
      steps: [],
    });
    expect(launchPlan.scenes[launchPlan.scenes.length - 1]).toMatchObject({
      kind: "outro",
      ctaLabel: "Launch PulseBoard",
      titleAnimation: "blur-reveal",
      steps: [],
    });

    const layouts = launchPlan.scenes
      .filter((s) => s.kind === "recording")
      .map((s) => s.layout);
    expect(layouts).toContain("headline-top");
    expect(layouts).toContain("split-left");

    // Studio default remains recording-only
    const studioPlan = buildDeterministicPlan(discovery, { style: "studio" });
    expect(studioPlan.scenes.every((s) => s.kind === "recording")).toBe(true);
  });
});

describe("U17 Launch pacing profile & macro-zoom / spotlight hints", () => {
  it("applies tighter wait/settle/typing budgets, macro zooms >= 2.2, spotlight, and transitions in launch pacing", () => {
    const discovery: DiscoveryResult = {
      url: "http://localhost:3000",
      title: "PulseBoard",
      headings: ["PulseBoard"],
      elements: [
        scoreElement({
          selector: '[data-testid="new-task-btn"]',
          tag: "button",
          role: "button",
          label: "New Task",
          boundingBox: { x: 800, y: 260, width: 120, height: 42 },
          inViewport: true,
          hasTestId: true,
          hasId: false,
          isPrimaryStyled: true,
          inNav: false,
        }),
        scoreElement({
          selector: '[data-testid="task-input"]',
          tag: "input",
          role: "textbox",
          label: "Task title",
          boundingBox: { x: 200, y: 260, width: 400, height: 42 },
          inViewport: true,
          hasTestId: true,
          hasId: false,
          isPrimaryStyled: false,
          inNav: false,
          inputType: "text",
          placeholder: "Add task title...",
        }),
        scoreElement({
          selector: '[data-testid="tab-analytics"]',
          tag: "button",
          role: "tab",
          label: "Analytics",
          boundingBox: { x: 460, y: 40, width: 100, height: 34 },
          inViewport: true,
          hasTestId: true,
          hasId: false,
          isPrimaryStyled: false,
          inNav: true,
        }),
      ],
      pageHeight: 900,
      viewportWidth: 1440,
      viewportHeight: 900,
    };

    const demoPlan = buildDeterministicPlan(discovery, { style: "studio", pacing: "demo" });
    const launchPlan = buildDeterministicPlan(discovery, { style: "launch", pacing: "launch" });

    const sumStepTime = (plan: ReturnType<typeof buildDeterministicPlan>) =>
      plan.scenes
        .filter((s) => s.kind === "recording")
        .flatMap((s) => s.steps)
        .reduce((acc, step) => {
          if (step.action === "wait") return acc + step.ms;
          if (step.action === "hover") return acc + step.durationMs;
          return acc + step.settleMs;
        }, 0);

    expect(sumStepTime(launchPlan)).toBeLessThan(sumStepTime(demoPlan));

    const workflowScene = launchPlan.scenes.find((s) => s.id === "scene-2-workflow");
    expect(workflowScene?.transition).toBe("whip-left");
    const firstClick = workflowScene?.steps.find((s) => s.action === "click");
    expect(firstClick?.action).toBe("click");
    if (firstClick?.action === "click") {
      expect(firstClick.zoom).toBeGreaterThanOrEqual(2.2);
      expect(firstClick.spotlight).toBe(true);
    }

    const exploreScene = launchPlan.scenes.find((s) => s.id === "scene-3-explore");
    expect(exploreScene?.transition).toBe("whip-up");
  });
});
