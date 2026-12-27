# Tasks & Verification Checklist: U16

- [x] Create branch `feat/36-launch-storyboarder` from `develop`.
- [x] Author `specs/units/U16-launch-storyboarder/{spec,plan,tasks}.md`.
- [x] Extend `src/discover/{types,salience,planner}.ts` for `style: "launch"`.
- [x] Update `src/record/{telemetry-collector,browser-runner}.ts` to preserve interstitial scene markers cleanly.
- [x] Add unit tests in `test/discover.test.ts`.
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [ ] Open PR (`Closes #36`), wait for green `ci`, squash-merge into `develop`.
