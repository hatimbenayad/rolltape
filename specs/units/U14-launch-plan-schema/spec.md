# Unit Spec: U14 — Launch Plan Schema (Scene Kinds, Layouts, Transitions & Spotlight)

- **Issue:** `#34`
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** `#33` (`U13`)

## 1. Objective
Extend `RollTapePlanSchema` (`src/schema/plan.ts`) and `TelemetrySceneMarkerSchema` / event schemas (`src/schema/telemetry.ts`) with 100% backward-compatible additive fields supporting multi-kind launch scenes (`recording`, `title`, `outro`), layouts (`center`, `split-left`, `split-right`, `headline-top`), scene transitions (`none`, `whip-left`, `whip-up`, `blur-zoom`, `fade`), kinetic title typography metadata, macro zoom up to `3.2x`, and `spotlight` step hints.

## 2. Behavioral Requirements
1. **New Enums:**
   - `SceneKindSchema`: `"recording" | "title" | "outro"` (default `"recording"`).
   - `SceneLayoutSchema`: `"center" | "split-left" | "split-right" | "headline-top"` (default `"center"`).
   - `SceneTransitionSchema`: `"none" | "whip-left" | "whip-up" | "blur-zoom" | "fade"` (default `"none"`).
   - `TitleAnimationSchema`: `"blur-reveal" | "caret-type" | "pop"`.
2. **Multi-Kind Scene Validation:**
   - `recording` scenes MUST have `steps.length >= 1`.
   - `title` and `outro` scenes MAY omit `steps` (defaults to `[]`) and support `headline`, `accentWord`, `subtitle`, `ctaLabel`, `titleAnimation`, and `durationMs` (`400..15000`).
3. **Spotlight & Macro Zoom Hints:**
   - `click`, `type`, and `hover` steps support optional `spotlight?: boolean` and `zoom` up to `3.2`.
   - `SceneCameraSchema.focusZoom` and `ZoomHintSchema` support up to `3.2`.
   - `TelemetrySceneMarkerSchema` accepts optional launch metadata (`kind`, `layout`, `transition`, `headline`, `accentWord`, `subtitle`, `ctaLabel`, `titleAnimation`, `durationMs`) and `click`/`hover`/`focus` telemetry events accept optional `spotlight?: boolean`.

## 3. Acceptance Criteria
- [ ] All existing `v0.1.0` plan & telemetry fixtures continue to pass untouched.
- [ ] `title`/`outro` scenes without steps pass; `recording` scenes without steps fail cleanly with path error.
- [ ] Macro zoom `3.2` passes; `3.3` fails.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
