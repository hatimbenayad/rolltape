# Implementation Plan: U12 — Launch Polish & Release Automation

## File Map
- `scripts/generate-hero-demo.ts` — Reproducible self-recording script producing `assets/hero-demo.gif`, `assets/hero-preview.png`, and optional 60fps MP4.
- `assets/hero-demo.gif` & `assets/hero-preview.png` — Self-recorded hero demo outputs.
- `README.md` — Launch-ready project README with hero demo right at the top.
- `llms.txt` — Structured LLM/agent index.
- `SECURITY.md` & `CONTRIBUTING.md` — Security disclosure & GitFlow/AI-DLC contributor guide.
- `.github/ISSUE_TEMPLATE/{bug_report.yml,feature_request.yml}` & `.github/PULL_REQUEST_TEMPLATE.md`.
- `.github/workflows/release.yml` — Tag-triggered release verification workflow.
