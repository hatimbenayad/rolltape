# Tasks & Verification Checklist: U29

- [x] Create branch `feat/49-cli-launch-mode` from `develop`.
- [x] Author `specs/units/U29-cli-launch-mode/{spec,plan,tasks}.md`.
- [x] Update `src/cli/orchestrator.ts` to forward `style`, `pacing`, and `viewport`.
- [x] Update `src/cli/index.ts` with launch flags, smart `--style launch` defaults, and fail-fast Zod validation.
- [x] Add `test/cli-launch.test.ts`.
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [x] Open PR (`Closes #49`), wait for green `ci`, squash-merge into `develop`.
