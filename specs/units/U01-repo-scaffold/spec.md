# Unit Spec: U01 — Repo Scaffold, TypeScript/ESM Tooling, Lint & Test Harness

- **Issue:** `#2`
- **Milestone:** `v0.1.0 - Core Pipeline`
- **Dependencies:** `#1` (Inception Specs)

## 1. Objective
Establish a strict, zero-warning TypeScript ESM single-package workspace with deterministic builds (`tsup`), unit testing (`vitest`), linting (`eslint` 9 flat config + `typescript-eslint`), modular `src/` domain stubs, and an enforced GitHub Actions `ci` pipeline.

## 2. Behavioral Requirements
1. **Package Metadata & Scripts (`package.json`):**
   - `"name": "rolltape"`, `"version": "0.1.0"`, `"type": "module"`, `"license": "MIT"`.
   - `"engines": { "node": ">=22.0.0" }`.
   - `"bin": { "rolltape": "./dist/cli/index.js" }` with `#!/usr/bin/env node` banner on CLI build output.
   - Scripts: `build`, `typecheck`, `lint`, `test`, `test:watch`.
   - `"files"` includes `dist`, `skills`, `SKILL.md`, `llms.txt`, `README.md`, `LICENSE`.
2. **TypeScript Configuration (`tsconfig.json`):**
   - `strict: true`, `noUncheckedIndexedAccess: true`, `module: "NodeNext"`, `moduleResolution: "NodeNext"`, `target: "ES2022"`, `jsx: "react-jsx"`, `isolatedModules: true`, `noEmit: true`.
3. **Module Skeleton (`src/`):**
   - Domain entrypoints matching `specs/architecture.md`: `schema`, `discover`, `record`, `motion`, `studio`, `audio`, `cli`, `mcp`, plus root `src/index.ts` exporting `ROLLTAPE_VERSION` and domain namespaces.
   - Minimal CLI placeholder (`src/cli/index.ts`) that cleanly reports version/status and exits `0` without errors (full CLI implemented in `U08`).
4. **Lint & Test Harness:**
   - ESLint 9 flat config linting `src/**/*.ts` and `test/**/*.ts` with strict TypeScript rules and zero warnings allowed (`--max-warnings 0`).
   - Vitest configured for Node environment with clean test discovery under `test/**/*.test.ts`.
5. **CI Workflow (`.github/workflows/ci.yml`):**
   - Unconditionally enforces SDD spec check, `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` on every PR and push to `develop`/`main`.

## 3. Edge Cases & Constraints
- Must build and pass identically on Windows (local) and Ubuntu Linux (GitHub Actions CI).
- Must use `pnpm-lock.yaml` compatible with `pnpm@8` in CI (`--frozen-lockfile`).
- Zero `any` leaks or suppressed lint rules.

## 4. Acceptance Criteria
- [ ] `pnpm typecheck` exits `0`.
- [ ] `pnpm lint` exits `0` with `--max-warnings 0`.
- [ ] `pnpm test` runs smoke suite and exits `0`.
- [ ] `pnpm build` emits ESM bundles and `.d.ts` files under `dist/`.
- [ ] `node dist/cli/index.js --version` prints `0.1.0` and exits `0`.
- [ ] GitHub Actions `ci` check passes on PR targeting `develop`.
