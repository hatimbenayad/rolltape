# Unit Spec: U33 — Reusable Composite GitHub Action (`action.yml`)

- **Issue:** #75

## Purpose
Provide a zero-config composite GitHub Action at repository root (`action.yml`) and usage guide (`docs/github-action.md`) so any repository can automatically record and upload a 60fps `rolltape` product demo or launch trailer in CI.

## Acceptance Criteria
1. `action.yml` declares a `composite` action with inputs `url`, `style`, `preset`, `theme`, `window-frame`, `bgm`, `brand`, `out`, and output `video-path`.
2. `docs/github-action.md` includes copy-paste GitHub Actions workflow examples for PR demo artifacts.
3. `test/action.test.ts` validates `action.yml` structure, composite runner, and default values against `rolltape` Zod schemas.
