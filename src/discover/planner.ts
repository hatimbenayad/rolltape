import { discoverApp } from "./dom-inspector.js";
import { refinePlanWithLlm } from "./llm-refiner.js";
import { buildDeterministicPlan } from "./salience.js";
import type { PlanGenerationResult, PlanOptions } from "./types.js";

export async function generatePlan(options: PlanOptions): Promise<PlanGenerationResult> {
  const discovery = await discoverApp(options);
  const baselinePlan = buildDeterministicPlan(discovery, {
    maxScenes: options.maxScenes,
    goal: options.goal,
    style: options.style,
    pacing: options.pacing,
  });

  if (!options.useAi) {
    return {
      plan: baselinePlan,
      discovery,
      aiRefined: false,
    };
  }

  const refined = await refinePlanWithLlm(
    {
      discovery,
      baselinePlan,
      goal: options.goal,
    },
    options.llmTransport,
  );

  return {
    plan: refined.plan,
    discovery,
    aiRefined: refined.aiRefined,
  };
}
