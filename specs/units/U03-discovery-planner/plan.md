# Implementation Plan: U03 — App Discovery & Storyboard Generator

## Dependencies to Add
- `playwright` in `package.json` (`dependencies`) + update `.github/workflows/ci.yml` to cache and install Playwright Chromium for browser integration tests.

## File Map
- `src/discover/types.ts` — `DiscoveredElement`, `ProjectContext`, `DiscoveryResult`, `DiscoverOptions`, `PlanOptions`, `DiscoveryError`.
- `src/discover/project-context.ts` — Safe local `package.json` and `README.md` metadata reader.
- `src/discover/salience.ts` — Pure deterministic element classifier, destructive-action guard, salience ranker, and `buildDeterministicPlan`.
- `src/discover/dom-inspector.ts` — Playwright DOM extractor and resilient selector builder (`discoverApp`).
- `src/discover/llm-refiner.ts` — Opt-in LLM refinement adapter (OpenAI/Anthropic/Gemini via native `fetch` + injectable transport) with strict Zod re-validation and fallback.
- `src/discover/planner.ts` — End-to-end `generatePlan` orchestrating `discoverApp`, `buildDeterministicPlan`, and optional `refinePlanWithLlm`.
- `src/discover/index.ts` — Barrel exports.
- `test/discover.test.ts` — Unit tests for salience/planner/LLM fallback + real Playwright integration test against local HTTP fixture server.
