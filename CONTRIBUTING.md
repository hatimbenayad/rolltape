# Contributing to `rolltape`

Thank you for contributing to `rolltape`! This repository follows **Spec-Driven Development (SDD)**, **AI-DLC**, and **GitFlow**.

## Branching Model
- `develop` is the default integration branch. All feature, fix, spec, and chore PRs MUST target `develop`.
- `main` is strictly for tagged production releases (`release/vX.Y.Z` -> `main`).
- Branch naming: `feat/<issue>-<slug>`, `fix/<issue>-<slug>`, `spec/<issue>-<slug>`, `chore/<issue>-<slug>`.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`).

## Local Setup

```bash
pnpm install
pnpm exec playwright install chromium
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

## Engineering Bar
Review [`specs/constitution.md`](specs/constitution.md) before opening a PR:
1. Validate all JSON boundaries with Zod v3 (`src/schema/`).
2. Keep `src/motion/` 100% pure, deterministic, and free of React/Playwright/fs dependencies.
3. Preserve zero stdout pollution in `--json` CLI mode and `rolltape mcp` stdio mode.
4. Keep `pnpm typecheck`, `pnpm lint --max-warnings 0`, `pnpm test`, and `pnpm build` 100% green — never skip tests or disable lint rules.
