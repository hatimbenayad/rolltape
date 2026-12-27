# Unit Spec: U13 — `v0.2.0` Launch Video Engine Specs, Architecture & 20-Unit DAG

- **Issue:** `#33`
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** `v0.1.0` baseline

## 1. Objective
Establish the `v0.2.0` Launch Video Engine specifications under `/specs` as the single source of truth before writing any `v0.2.0` application code (strict SDD compliance).

## 2. Scope of Updates
- `specs/product-spec.md`: Document `--style launch`, `--pacing launch`, `--brand`, `--bgm`, bright Apple/pastel themes (`apple-clean`, `pastel-aurora`, `violet-glow`), mobile device frames (`iphone-dark`, `iphone-light`), kinetic typography interstitials, and MCP Launch Mode upgrades.
- `specs/architecture.md`: Document backward-compatible `v1.0` additive plan/config contracts, pure 3D spring camera rig (`rotateX/Y/Z` + sheen), focus spotlight (`targetBox` cutout + macro zoom up to `3.2x`), directional whip-blur transitions, multi-kind `videoTimeMs` timeline alignment, living `sin/cos(frame)` backdrops, and auto-ducked BGM + procedural ambient synth.
- `specs/units-of-work.md`: Append `v0.2.0` 20-unit DAG (`U13`–`U32` -> Issues `#33`–`#52`).
- `specs/bolt-plan.md`: Append Bolts 8–13 mapped to `v0.2.0 - Launch Video Engine`.

## 3. Acceptance Criteria
- [ ] All 4 core spec documents updated cleanly with zero contradictions against `specs/constitution.md`.
- [ ] GitHub Actions `ci` passes on PR targeting `develop`.
