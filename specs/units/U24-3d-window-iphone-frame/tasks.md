# Tasks & Verification Checklist: U24

- [x] Create branch `feat/44-3d-window-iphone-frame` from `develop`.
- [x] Author `specs/units/U24-3d-window-iphone-frame/{spec,plan,tasks}.md`.
- [x] Update `src/studio/presets.ts` for iPhone frame titlebar height (`0`).
- [x] Upgrade `src/studio/components/WindowFrame.tsx` with 3D perspective stage, specular sheen, and `iphone-dark` / `iphone-light` chrome.
- [x] Wire `motion.camera3d` and `config.camera3d.sheen` in `src/studio/RollTapeComposition.tsx` and export helpers from `src/studio/index.ts`.
- [x] Add `test/window-frame-3d.test.ts` (geometry unit tests + Remotion still render checks).
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [x] Open PR (`Closes #44`), wait for green `ci`, squash-merge into `develop`.
