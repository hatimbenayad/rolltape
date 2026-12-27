import { safeParsePlan } from "../schema/index.js";
import type { RollTapePlan } from "../schema/index.js";
import type { LlmRefinementInput, LlmTransport } from "./types.js";

function extractJsonBlock(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return raw.slice(firstBrace, lastBrace + 1);
  }
  return raw.trim();
}

function buildRefinementPrompt(input: LlmRefinementInput): string {
  const compactElements = input.discovery.elements
    .filter((el) => !el.isDestructive)
    .slice(0, 15)
    .map((el) => ({
      selector: el.selector,
      category: el.category,
      label: el.label,
      salience: el.salience,
    }));

  return [
    "You are refining a RollTape product demo storyboard JSON.",
    "Return ONLY valid JSON matching the exact RollTapePlan v1.0 schema.",
    "Only use selectors from the discovered elements list or baseline plan.",
    "Keep captions punchy (under 85 characters) and avoid destructive buttons.",
    input.goal ? `Demo Goal: ${input.goal}` : "",
    `Discovered Elements:\n${JSON.stringify(compactElements, null, 2)}`,
    `Baseline Plan:\n${JSON.stringify(input.baselinePlan, null, 2)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function createEnvLlmTransport(): LlmTransport | undefined {
  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    return async (prompt: string): Promise<string> => {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: process.env.ROLLTAPE_OPENAI_MODEL || "gpt-4o-mini",
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!response.ok) {
        throw new Error(`OpenAI API returned HTTP ${response.status}`);
      }
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return data.choices?.[0]?.message?.content ?? "";
    };
  }

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (anthropicKey) {
    return async (prompt: string): Promise<string> => {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": anthropicKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: process.env.ROLLTAPE_ANTHROPIC_MODEL || "claude-3-5-haiku-latest",
          max_tokens: 2048,
          temperature: 0.2,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!response.ok) {
        throw new Error(`Anthropic API returned HTTP ${response.status}`);
      }
      const data = (await response.json()) as {
        content?: Array<{ text?: string }>;
      };
      return data.content?.[0]?.text ?? "";
    };
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    return async (prompt: string): Promise<string> => {
      const model = process.env.ROLLTAPE_GEMINI_MODEL || "gemini-2.0-flash";
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
        },
      );
      if (!response.ok) {
        throw new Error(`Gemini API returned HTTP ${response.status}`);
      }
      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    };
  }

  return undefined;
}

export async function refinePlanWithLlm(
  input: LlmRefinementInput,
  customTransport?: LlmTransport,
): Promise<{ plan: RollTapePlan; aiRefined: boolean }> {
  const transport = customTransport ?? createEnvLlmTransport();
  if (!transport) {
    return { plan: input.baselinePlan, aiRefined: false };
  }

  try {
    const prompt = buildRefinementPrompt(input);
    const rawOutput = await transport(prompt);
    const jsonText = extractJsonBlock(rawOutput);
    const parsedJson = JSON.parse(jsonText) as Record<string, unknown>;
    const candidate = {
      ...parsedJson,
      meta: {
        ...(typeof parsedJson.meta === "object" && parsedJson.meta !== null
          ? parsedJson.meta
          : {}),
        url: input.baselinePlan.meta.url,
        planner: "ai-refined",
      },
    };
    const validated = safeParsePlan(candidate);
    if (!validated.success) {
      return { plan: input.baselinePlan, aiRefined: false };
    }
    return { plan: validated.data, aiRefined: true };
  } catch {
    return { plan: input.baselinePlan, aiRefined: false };
  }
}
