# Tasks & Verification Checklist: U01

- [x] Create branch `chore/2-repo-scaffold` from `develop`.
- [x] Write `specs/units/U01-repo-scaffold/{spec,plan,tasks}.md`.
- [x] Create `package.json`, `tsconfig.json`, `tsup.config.ts`, `vitest.config.ts`, `eslint.config.js`, `.gitattributes`.
- [x] Create modular `src/` domain stubs and `src/cli/index.ts`.
- [x] Create `test/smoke.test.ts`.
- [x] Upgrade `.github/workflows/ci.yml` to run unconditional typecheck/lint/test/build.
- [x] Run `pnpm install` and commit `pnpm-lock.yaml`.
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, and `node dist/cli/index.js --version`.
- [ ] Open PR (`Closes #2`), wait for green `ci`, squash-merge into `develop`.
