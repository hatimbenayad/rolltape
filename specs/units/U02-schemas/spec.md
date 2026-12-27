# Unit Spec: U02 — Zod Schemas & Core Contracts

- **Issue:** `#3`
- **Milestone:** `v0.1.0 - Core Pipeline`
- **Dependencies:** `#2` (`U01`)

## 1. Objective
Define strict, versioned Zod v3 runtime schemas, static TypeScript types, validation helpers, and deterministic JSON serializers for `rolltape`'s three core contracts:
1. `RollTapePlan` (`rolltape.plan.json`)
2. `RollTapeTelemetry` (`telemetry.json`)
3. `RenderConfig` (studio render presets, framing, motion physics, captions, and audio)

## 2. Behavioral Requirements
1. **Plan Schema (`RollTapePlanSchema`):**
   - `version`: literal `"1.0"`.
   - `meta`: `title` (non-empty), `url` (valid `http:` or `https:` URL), `generatedAt` (optional ISO string), `planner` (`"deterministic" | "ai-refined" | "manual"`, default `"deterministic"`).
   - `viewport`: `width` (`320..3840`, default `1440`), `height` (`320..2160`, default `900`), `deviceScaleFactor` (`1..3`, default `2`).
   - `scenes`: non-empty array of scenes with unique `id`s, `title`, optional `caption` & `narration`, `camera` (`defaultZoom`, `focusZoom`), and non-empty `steps`.
   - `steps`: discriminated union supporting `click`, `type`, `hover`, `scroll`, `press`, `wait`, `navigate`.
2. **Telemetry Schema (`RollTapeTelemetrySchema`):**
   - `version`: literal `"1.0"`.
   - `capture`: `url`, `viewportWidth`, `viewportHeight`, `deviceScaleFactor`, `fps` (default `60`), `durationMs` (`> 0`), `rawVideoFile` (non-empty), `recordingStartEpochMs`.
   - `scenes`: array of scene markers (`id`, `title`, optional `caption`/`narration`, `startMs`, `endMs` with `endMs >= startMs`).
   - `events`: monotonically non-decreasing `tMs` discriminated union of `scene`, `pointer`, `click`, `hover`, `key`, `scroll`, `focus`.
3. **Render Config Schema (`RenderConfigSchema`):**
   - Presets: `"16:9" | "1:1" | "9:16" | "gif"` (default `"16:9"`).
   - Themes: `"studio-dark" | "aurora" | "sunset" | "slate" | "minimal-light"` (default `"studio-dark"`).
   - Window frames: `"macos-dark" | "macos-light" | "minimal" | "none"` (default `"macos-dark"`).
   - Audio modes: `"off" | "sfx" | "tts"` (default `"sfx"`) + TTS providers `"silent" | "kokoro" | "edge-tts"` (default `"silent"`).
   - Physics parameters for cursor (`sizePx`, `clickRipple`, `arcCurvature`, `minTravelMs`, `maxTravelMs`) and spring camera (`defaultFocusZoom`, `maxZoom`, `stiffness`, `damping`, `mass`, `holdMs`, `mergeWindowMs`).
4. **Validation & Serialization Helpers:**
   - `parsePlan`, `safeParsePlan`, `parseTelemetry`, `safeParseTelemetry`, `parseRenderConfig`, `safeParseRenderConfig`.
   - `RollTapeValidationError` carries `issues` and human-readable `formatZodError` message listing exact field paths.
   - `serializeStableJson` emits deterministic 2-space JSON ending with `\n`.

## 3. Edge Cases
- Reject non-HTTP protocols (`file://`, `javascript:`) in `meta.url` and `capture.url`.
- Allow relative paths starting with `/` in `navigate` step `url` (e.g., `/settings`) as well as full HTTP(S) URLs.
- Reject duplicate `scene.id` values in `RollTapePlanSchema`.
- Reject non-monotonic event timestamps (`events[i].tMs < events[i-1].tMs`) and inverted scene spans (`endMs < startMs`) in `RollTapeTelemetrySchema`.
- Reject `maxZoom < defaultFocusZoom` in `ZoomPhysicsConfigSchema`.

## 4. Acceptance Criteria
- [ ] All schemas and types exported cleanly from `src/schema/index.ts` and root `src/index.ts`.
- [ ] `src/schema/` depends ONLY on `zod` (zero Node fs/Playwright/Remotion imports).
- [ ] Comprehensive Vitest suite covers valid fixtures, defaults, all edge cases, error formatting, and round-trip JSON serialization.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` all pass with zero warnings.
