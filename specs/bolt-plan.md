# `rolltape` AI-DLC Bolt Plan

> Delivery schedule grouping all Units of Work into focused Bolts mapped to GitHub Milestones, Issues, and Human Verification Gates.

---

## Phase 1: Inception

### Bolt 0 — Governance, Specs & Baseline CI
- **Milestone:** `v0.1.0 - Core Pipeline`
- **Issues:** `#1`
- **Deliverables:**
  - Public repo `hatimbenayad/rolltape` with GitFlow (`main` + default `develop`), solo-maintainer branch rulesets (`0` approvals, PR + `ci` required, no force-push/deletion), labels, and milestones.
  - `/specs` baseline (`constitution.md`, `product-spec.md`, `architecture.md`, `units-of-work.md`, `bolt-plan.md`).
  - Baseline `.github/workflows/ci.yml` verifying required `ci` check.
- **Gate:** **HUMAN VERIFICATION GATE #1** — Pause after PR #1 merges and wait for explicit *"Proceed to Construction"*.

---

## Phase 2: Construction

### Bolt 1 — Foundation & Contracts
- **Milestone:** `v0.1.0 - Core Pipeline`
- **Issues:** `#2` (`U01`), `#3` (`U02`)
- **Outcome:** Strict TypeScript/ESM repo scaffold, full CI pipeline (`typecheck`, `lint`, `test`, `build`), and rock-solid Zod schemas for `rolltape.plan.json`, `telemetry.json`, and `render-config`.
- **Bolt Checkpoint #1:** Report merged PRs (`U01`, `U02`) and schema test evidence.

### Bolt 2 — Discovery & Retina Telemetry Capture
- **Milestone:** `v0.1.0 - Core Pipeline`
- **Issues:** `#4` (`U03`), `#5` (`U04`)
- **Outcome:** Working `discover -> plan -> record` core pipeline: connects to any localhost app, generates a deterministic storyboard, records 2x Retina headless Chromium with OS cursor hidden, normalizes to 60fps CFR MP4, and writes synchronized `telemetry.json`.
- **Bolt Checkpoint #2 (Milestone 1 Complete):** Report merged PRs (`U03`, `U04`), demonstrate real recording telemetry output on a local fixture, confirm readiness for Studio Motion.

### Bolt 3 — Screen Studio Motion Physics & Remotion Compositor
- **Milestone:** `v0.2.0 - Studio Motion & Audio`
- **Issues:** `#6` (`U05`), `#7` (`U06`)
- **Outcome:** Deterministic 60fps Bézier cursor + spring-physics auto-zoom/pan engine (`U05`) wired into the Remotion macOS window framing, background themes, keystroke HUD, captions, and MP4/GIF renderer (`U06`).
- **Bolt Checkpoint #3:** Render and visually inspect a real sample 60fps MP4 clip and PNG stills; verify cursor arc smoothness, zoom feel, and macOS framing before adding audio.

### Bolt 4 — Procedural Audio SFX & Pluggable Voiceover
- **Milestone:** `v0.2.0 - Studio Motion & Audio`
- **Issues:** `#8` (`U07`)
- **Outcome:** Zero-asset procedural click/keystroke/whoosh WAV synthesis synced to telemetry + pluggable local TTS provider interface (`silent` default, optional `kokoro`/`edge-tts`).
- **Bolt Checkpoint #4 (Milestone 2 Complete):** Report merged PR (`U07`), verify muxed MP4 with crisp synced SFX audio.

### Bolt 5 — Developer UX: CLI, MCP Server & Agent Skill
- **Milestone:** `v0.3.0 - MCP, Skill & Launch`
- **Issues:** `#9` (`U08`), `#10` (`U09`), `#11` (`U10`)
- **Outcome:** One-command `npx rolltape http://localhost:3000`, `rolltape doctor`, stdio MCP server with 5 tools (`discover_app`, `plan_demo`, `record_flow`, `render_video`, `inspect_frame`), and portable `skills/rolltape/SKILL.md` + root `SKILL.md`.
- **Bolt Checkpoint #5:** Report merged PRs (`U08`, `U09`, `U10`) and verify CLI + MCP tool invocation evidence.

### Bolt 6 — Bundled Demo Fixture & E2E Visual Regression
- **Milestone:** `v0.3.0 - MCP, Skill & Launch`
- **Issues:** `#12` (`U11`)
- **Outcome:** Self-contained `fixtures/demo-app/` interactive workspace app and automated E2E pipeline test asserting 60fps MP4, palette GIF, audio streams, and non-blank visual frames via `ffprobe` and `inspect_frame`.
- **Bolt Checkpoint #6:** Report merged PR (`U11`) and confirm green end-to-end visual pipeline before Phase 3 Operations.

---

## Phase 3: Operations

### Bolt 7 — Self-Recorded Hero Demo, Launch Docs & `v0.1.0` Release
- **Milestone:** `v0.3.0 - MCP, Skill & Launch`
- **Issues:** `#13` (`U12`) + Release PR (`release/v0.1.0` -> `main`)
- **Outcome:**
  - Self-recorded hero demo GIF & MP4 created by running `rolltape` on `fixtures/demo-app/`.
  - Launch-grade `README.md`, `llms.txt`, `SECURITY.md`, `CONTRIBUTING.md`, Issue/PR templates, and `CHANGELOG.md`.
  - Release branch `release/v0.1.0` -> PR to `main`.
- **Gate:** **HUMAN VERIFICATION GATE #2** — Pause before merging `release/v0.1.0` into `main`, tagging `v0.1.0`, creating the GitHub Release, and opening the back-merge PR `main` -> `develop`.
