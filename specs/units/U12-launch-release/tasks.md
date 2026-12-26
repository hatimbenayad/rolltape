# Tasks & Verification Checklist: U12

- [x] Create branch `feat/13-launch-polish` from `develop`.
- [x] Author `specs/units/U12-launch-release/{spec,plan,tasks}.md`.
- [x] Create `scripts/generate-hero-demo.ts` and self-record `assets/hero-demo.gif` & `assets/hero-preview.png` (+ 60fps hero MP4 in scratch for verification).
- [x] Visually inspect `assets/hero-preview.png` (pixel-exact cursor/ripple lock, 1.54x edge-clamped spring zoom, macOS chrome, toast & captions verified).
- [x] Author `README.md`, `llms.txt`, `SECURITY.md`, `CONTRIBUTING.md`, GitHub Issue/PR templates, and `.github/workflows/release.yml`.
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [ ] Open PR (`Closes #13`), wait for green `ci`, squash-merge into `develop`.
