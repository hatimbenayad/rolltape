# Unit Spec: U16 — Launch Storyboarder (Auto-Hook Title, Beat Interstitials & Brand Outro)

- **Issue:** `#36`
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** `#34` (`U14`), `#35` (`U15`)

## 1. Objective
Upgrade `src/discover/` so passing `style: "launch"` automatically turns discovered localhost UI elements into a cohesive SaaS launch trailer storyboard with an opening kinetic hook card (`kind: "title"`), varied recording layouts (`center`, `headline-top`, `split-left`), and a closing brand CTA card (`kind: "outro"`), while keeping `style: "studio"` 100% unchanged and ensuring `src/record/` preserves interstitial scene metadata cleanly.

## 2. Behavioral Requirements
1. **Launch Auto-Hook (`kind: "title"`):**
   - Prepends `scene-0-hook` with extracted clean brand name (`"Introducing <AppName>"`), `accentWord: <AppName>`, `titleAnimation: "caret-type"`, `durationMs: 1800`, and `steps: []`.
2. **Varied Recording Layouts:**
   - Assigns layouts across recording scenes (`center` -> `headline-top` -> `split-left`) along with crisp `headline` and `accentWord` copy for split/headline-top framing.
3. **Brand CTA Outro (`kind: "outro"`):**
   - Appends `scene-outro-cta` with `headline`, `accentWord`, optional `subtitle`, `ctaLabel`, `titleAnimation: "blur-reveal"`, `durationMs: 2000`, and `steps: []`.
4. **Recorder Compatibility:**
   - `TelemetryCollector.beginScene` preserves launch scene metadata (`kind`, `layout`, `transition`, `headline`, `accentWord`, `subtitle`, `ctaLabel`, `titleAnimation`, `durationMs`).
   - `recordFlow` skips Playwright step execution on `title`/`outro` scenes while recording their markers into `telemetry.scenes`.
5. **Studio Default Preservation:**
   - `style: "studio"` (or omitted) produces the exact same `v0.1.0` recording-only storyboard.

## 3. Acceptance Criteria
- [ ] `buildDeterministicPlan(discovery, { style: "launch" })` outputs a schema-valid plan beginning with `kind: "title"`, containing varied recording layouts, and ending with `kind: "outro"`.
- [ ] Destructive elements remain excluded in both `studio` and `launch` styles.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
