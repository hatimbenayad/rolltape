# Unit Spec: U03 — App Discovery & Zero-Config Storyboard Generator

- **Issue:** `#4`
- **Milestone:** `v0.1.0 - Core Pipeline`
- **Dependencies:** `#3` (`U02`)

## 1. Objective
Implement `src/discover/` so `rolltape` can inspect any live `localhost` web app via Playwright, read optional local project metadata (`package.json`, `README.md`), score visible interactive elements, and synthesize a clean, editable, schema-valid `rolltape.plan.json` with **zero API keys required** (plus opt-in `--ai` LLM refinement with automatic deterministic fallback).

## 2. Behavioral Requirements
1. **DOM Inspection (`discoverApp`):**
   - Navigates headless Chromium to `url` at configured viewport (`1440x900` default), waits for `domcontentloaded` and bounded `networkidle` settle (so HMR/WebSocket dev servers never hang).
   - Extracts `title`, meta `description`, top headings (`h1`/`h2`), full `pageHeight`, and visible interactive elements (`button`, `a[href]`, `[role="button"]`, `[role="tab"]`, `input`, `textarea`, `select`, `[data-testid]`).
   - Computes resilient selectors in priority order: `[data-testid="..."]` -> `#id` -> `[aria-label="..."]` -> `tag[name="..."]` -> scoped structural CSS path.
   - Filters out hidden, zero-size (`< 12x12px`), or disabled elements.
2. **Project Context (`readProjectContext`):**
   - If `projectDir` is supplied, safely reads `package.json` (`name`, `description`, `keywords`) and `README.md` (first meaningful tagline/paragraph) without failing when missing.
3. **Deterministic Salience & Storyboarder (`buildDeterministicPlan`):**
   - Classifies elements (`cta`, `tab`, `input`, `nav`, `toggle`, `link`, `other`) and assigns deterministic salience scores (`0..100`).
   - Explicitly deprioritizes/excludes destructive controls (`delete`, `remove`, `destroy`, `logout`, `sign out`, `reset`).
   - Builds a cohesive 2–4 scene `RollTapePlan` (Overview -> Primary Interaction/Typing -> Explore/Scroll -> Wrap-up) validated through `parsePlan`.
   - Generates realistic, safe input text based on input type/placeholder/label (e.g., search query or demo task title).
4. **Optional LLM Refinement (`refinePlanWithLlm`):**
   - Only runs when `useAi: true` and an API key (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY`) or custom transport is provided.
   - Strictly validates LLM JSON output via `RollTapePlanSchema` and marks `meta.planner = "ai-refined"`.
   - On any network, parse, or validation error, falls back seamlessly to the deterministic plan without throwing.

## 3. Edge Cases
- Dev server with persistent WebSocket/SSE (HMR): `networkidle` timeout must be bounded (`<= 2500ms`) and non-fatal.
- Minimal static page with zero interactive elements: still produces a valid 1–2 scene showcase plan (intro wait + optional scroll).
- Unreachable URL: throws typed `DiscoveryError` with actionable remediation message.

## 4. Acceptance Criteria
- [ ] `discoverApp` and `generatePlan` exported from `src/discover/index.ts`.
- [ ] Destructive buttons are never selected into generated demo plans.
- [ ] Deterministic planner runs 100% offline with zero API keys and produces schema-valid `RollTapePlan`.
- [ ] Opt-in LLM refiner sets `planner: "ai-refined"` on valid response and falls back cleanly on invalid/failed responses.
- [ ] Real Playwright test against an ephemeral local HTTP fixture passes both locally and in GitHub Actions CI.
