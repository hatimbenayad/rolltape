# Implementation Plan: U01 — Repo Scaffold & Tooling

## File Map
- `package.json` — Package manifest, ESM config, scripts, `bin`, initial dependencies (`zod` + TS/lint/test/build devDependencies).
- `pnpm-lock.yaml` — Deterministic lockfile generated via `pnpm install`.
- `tsconfig.json` — Strict TypeScript compiler configuration.
- `tsup.config.ts` — ESM library + CLI bundler config (`src/index.ts`, `src/cli/index.ts`).
- `vitest.config.ts` — Vitest runner configuration.
- `eslint.config.js` — ESLint 9 flat config with `@eslint/js` and `typescript-eslint`.
- `src/index.ts` — Public API barrel and `ROLLTAPE_VERSION`.
- `src/{schema,discover,record,motion,studio,audio,mcp}/index.ts` — Modular domain placeholders with typed metadata exports.
- `src/cli/index.ts` — Executable CLI entrypoint stub supporting `--version` / `-v`.
- `test/smoke.test.ts` — Smoke tests verifying version export, module boundaries, and CLI entrypoint.
- `.github/workflows/ci.yml` — Upgraded unconditional CI pipeline.

## Implementation Order
1. Author root configuration files (`package.json`, `tsconfig.json`, `tsup.config.ts`, `vitest.config.ts`, `eslint.config.js`).
2. Create modular `src/` files and `test/smoke.test.ts`.
3. Update `.github/workflows/ci.yml`.
4. Run `pnpm install` to generate `pnpm-lock.yaml`.
5. Run local verification gate (`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, CLI version smoke test).
