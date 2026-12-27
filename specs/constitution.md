# `rolltape` Engineering Constitution

> Immutable engineering principles, visual craft standards, anti-slop rules, and lifecycle governance for `rolltape`.
> No application code may contradict this document without first updating it via a reviewed Pull Request.

---

## 1. Mission & Product North Star

`rolltape` is an open-source, local-first **Screen Studio for coding agents and developers**. Given any live `localhost` web app, `rolltape` produces a 60fps, publication-grade product demo video (or README GIF) in a single command (`npx rolltape http://localhost:3000`) or MCP tool call — with zero paid API keys required by default.

**The First-10-Seconds Rule:**
The visual quality of the first 10 seconds of output — smooth Bézier cursor choreography, tactile spring-physics auto-zoom, crisp Retina macOS window framing, and zero visual glitches — takes absolute priority over feature count.

---

## 2. Core Engineering Principles

### 2.1 Zero-Config, Local-First Determinism
- `rolltape http://localhost:3000` MUST succeed end-to-end with **zero API keys** and **zero mandatory config files**.
- Every pipeline stage (`discover -> plan -> record -> motion -> render`) is a pure, inspectable transformation between versioned JSON/media artifacts (`rolltape.plan.json`, `telemetry.json`, raw 60fps MP4, rendered output).
- Given identical `telemetry.json` and `render-config`, the motion engine (`src/motion/`) MUST produce **bit-for-bit identical** cursor coordinates, zoom scales, and camera focal points on every run and every OS.
- Optional AI features (LLM storyboard refinement, local TTS narration) MUST be strictly opt-in, schema-validated on return, and gracefully fall back to deterministic behavior on failure.

### 2.2 Visual Craft Bar (Screen Studio Standard)
Every rendered output MUST obey these non-negotiable visual invariants:
1. **No Robotic Teleporting:** The native OS cursor is hidden during recording (`* { cursor: none !important; }`). All visible cursor motion is synthesized from `telemetry.json` using cubic Bézier curves with Fitts'-law travel times, natural perpendicular arc curvature, subtle anticipation/ease-out, and tactile click compression + radial ripple.
2. **Spring-Physics Camera:** Zoom transitions (`1.0x` to `1.3x–2.0x`) use critically/under-damped spring physics (`stiffness`, `damping`, `mass`) — never linear ramps, never sudden jump cuts.
3. **Strict Edge Clamping:** Camera pan/zoom MUST clamp strictly within the recorded viewport bounds so the app window never pans off-canvas or reveals dead margins inside the browser bezel.
4. **Retina Clarity & Frame Accuracy:** Playwright records at `2x` DPR; FFmpeg normalizes raw capture to constant-frame-rate (CFR) 60fps before Remotion composition so seeking and telemetry alignment stay exact within ±1 frame (±16.67ms).
5. **Curated Studio Aesthetics:** macOS window chrome uses clean proportions (traffic lights, subtle hairline border, rounded corners, layered soft elevation shadow) over restrained, high-contrast studio backgrounds (`studio-dark`, `aurora`, `sunset`, `slate`, `minimal-light`).

### 2.3 Anti-Slop Rules
- **No Unvalidated Boundaries:** Every JSON input/output (`rolltape.plan.json`, `telemetry.json`, CLI config, MCP tool arguments) MUST be validated through strict Zod v3 schemas. Never pass raw `any` or untyped JSON across module boundaries.
- **No Stdout Pollution:** In `--json` CLI mode and `rolltape mcp` stdio mode, `stdout` is strictly reserved for protocol/JSON payloads. All diagnostics, progress, and debug logs MUST go to `stderr`.
- **No External Binary Blobs in Git:** Procedural click, keystroke, and zoom-whoosh SFX are synthesized in pure TypeScript PCM/WAV buffers (zero unverified audio downloads, 100% MIT original).
- **No Silent Failures or Swallowed Errors:** Every failure returns a typed error with an actionable remediation message and deterministic exit code (`0` success, `1` pipeline failure, `2` invalid args/schema, `3` browser/render/FFmpeg runtime error).
- **No Test Skipping or Lint Disabling:** Never disable ESLint rules, relax TypeScript `strict` flags, or skip failing tests to make CI pass. Fix root causes.
- **100% Standalone:** `rolltape` MUST have zero runtime coupling to external private repos or cloud APIs.

---

## 3. Architecture & Stack Commitments (Documented Inception Decisions)

| Decision | Choice | Rationale |
| :--- | :--- | :--- |
| **Repository Layout** | Single modular TypeScript package (`src/` domain modules) | Eliminates monorepo symlink/Remotion bundler friction across Windows/Linux/macOS and makes `npx rolltape` publishing single-artifact simple. |
| **Runtime & Package Manager** | Node.js `>= 22.0.0`, ESM (`"type": "module"`), `pnpm` `>= 8.14` | Matches modern LTS Node features, fast installs, native ESM across Playwright, Remotion, and MCP SDK. |
| **TypeScript Strictness** | `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: false` | Catches null/undefined/index bugs at compile time without fighting third-party React/Remotion types. |
| **Schema & Validation** | Zod v3 (`zod`) | Single source of truth for runtime validation, static TS types, and MCP tool parameter schemas. |
| **Browser Automation** | Playwright (`playwright`) | Reliable 2x DPR headless Chromium capture, accessible locator discovery, deterministic interaction APIs. |
| **Video Compositing** | Remotion (`remotion`, `@remotion/bundler`, `@remotion/renderer`) + FFmpeg | Deterministic frame-indexed React/SVG rendering at 60fps; FFmpeg handles CFR normalization and 2-pass palette GIF encoding. |
| **Default Storyboarder** | Zero-config deterministic DOM heuristic planner + optional `--ai` LLM refinement | Guarantees instant offline usability with zero API keys while enabling richer copy when a user opts in with an LLM key. |
| **CLI & MCP** | `commander`, `@clack/prompts`, `@modelcontextprotocol/sdk` | Familiar zero-friction developer UX + first-class stdio MCP server for Claude Code, Cursor, Codex, and Antigravity. |
| **Testing & Linting** | Vitest (`vitest`), ESLint 9 flat config (`typescript-eslint`), `tsup` | Fast deterministic unit/integration testing and clean single-package ESM build. |

---

## 4. Governance: AI-DLC + SDD + GitFlow

1. **Spec Before Code (SDD):** Every Unit of Work (`U01`–`U12`) MUST have `specs/units/<unit-id>/spec.md`, `plan.md`, and `tasks.md` committed on its feature branch before or alongside implementation.
2. **GitFlow Discipline:**
   - `main`: Production releases only (merge commits from `release/v*` or `hotfix/v*`, tagged `vX.Y.Z`, back-merged to `develop`).
   - `develop`: Default integration branch (squash merges from short-lived `spec/*`, `feat/*`, `fix/*`, `chore/*` branches).
   - Direct pushes, force pushes, and branch deletion are disabled on both `main` and `develop`.
3. **Atomic Issue → Branch → PR:** Every Unit maps 1:1 to a GitHub Issue, a dedicated branch, and a single PR targeting `develop` with `Closes #<issue>` and green `ci` status checks.
4. **Conventional Commits:** All commits and PR titles follow Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`).
