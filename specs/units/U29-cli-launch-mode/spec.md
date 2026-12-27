# Unit Spec: U29 — CLI Launch Mode Flags, Presets & Quick-Launch Orchestration

- **Issue:** #49
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** U17 (`#37`), U26 (`#46`), U28 (`#48`)

## 1. Purpose
Expose all `v0.2.0` Launch Video Engine capabilities through the zero-config CLI (`src/cli/index.ts` and `src/cli/orchestrator.ts`) so `npx rolltape http://localhost:3000 --style launch` produces a full SaaS launch trailer with zero extra flags, while preserving 100% backwards compatibility with `v0.1.0` default `"studio"` mode.

## 2. Public Interfaces
- `parseViewportFlag(raw: string): { width: number; height: number }`
- `parseBgmFlag(raw: string): { mode: "off" | "auto" | "file"; path?: string }`
- `buildRenderConfigFromFlags(flags: SharedRenderFlags): RenderConfig`
- CLI options on root `rolltape [url]` and `rolltape render`:
  - `--style <studio|launch>`
  - `--pacing <demo|launch>`
  - `--theme <studio-dark|aurora|sunset|slate|minimal-light|apple-clean|pastel-aurora|violet-glow>`
  - `--window-frame <macos-dark|macos-light|minimal|none|iphone-dark|iphone-light>`
  - `--brand <name>`, `--brand-badge <label>`, `--brand-position <top-left|top-right|bottom-left|bottom-right>`
  - `--bgm <off|auto|path>`, `--bgm-volume <0..1>`
  - `--camera-3d` / `--no-camera-3d`
  - `--spotlight` / `--no-spotlight`
  - `--viewport <WxH>` (root + `plan`)

## 3. Acceptance Criteria
1. `--style launch` automatically selects `pacing: "launch"`, `theme: "apple-clean"`, `windowFrame: "macos-light"` (or `"iphone-dark"` for `9:16`), `camera3d.enabled: true`, and `spotlight.enabled: true`, while honoring any explicit CLI override.
2. `rolltape plan <url> --style launch --pacing launch --viewport WxH --json` generates a launch-enriched storyboard with hook title and outro CTA scenes and emits clean JSON to stdout.
3. Invalid `--style`, `--pacing`, `--viewport`, `--theme`, `--window-frame`, or `--bgm-volume` flags fail fast with exit code `2` (`EXIT_CODES.INVALID_ARGS`) and zero stdout pollution in `--json` mode.
4. Vitest unit & live CLI tests verify all new flags, launch defaults, overrides, and error exit codes.
