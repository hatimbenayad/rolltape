# Tasks & Verification Checklist: U03

- [x] Create branch `feat/4-discovery-planner` from `develop`.
- [x] Author `specs/units/U03-discovery-planner/{spec,plan,tasks}.md`.
- [x] Add `playwright` dependency and update `.github/workflows/ci.yml` with Chromium setup.
- [x] Implement `src/discover/{types,project-context,salience,dom-inspector,llm-refiner,planner,index}.ts`.
- [x] Write `test/discover.test.ts` (unit + local HTTP Playwright integration test).
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [ ] Open PR (`Closes #4`), wait for green `ci`, squash-merge into `develop`.
