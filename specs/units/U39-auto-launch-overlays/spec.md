# Unit Spec: U39 — Auto-Extracted Launch Overlays, Cookie-Banner Guard & Dynamic Storyboarder

- **Issue:** #85

## Purpose
Upgrade `src/discover/salience.ts` so `--style launch` automatically:
1. Filters out cookie-consent banner controls (`Opt out`, `Privacy settings`, `Accept`, `Reject all`, `Cookie preferences`, etc.) so real websites never trigger disappearing-banner failures.
2. Uses `discovery.title` (not local `package.json`) as app name when targeting external non-localhost URLs.
3. Auto-extracts punchy feature pills/badges from real page headings & interactive labels and attaches spring-bouncing `overlays` to Launch Mode scenes, using `tilted-bleed` for the establishing shot.

## Acceptance Criteria
1. `isCookieConsentLabel` catches common cookie-banner buttons and excludes them from auto-planned steps.
2. `extractAppName` prefers page `<title>` for external URLs (`https://supabase.com` -> `"Supabase"` even when run inside another repo).
3. `buildDeterministicPlan(..., { style: "launch" })` auto-populates `overlays` on hook, recording, and outro scenes and uses `tilted-bleed` on `scene-1-overview`.
4. `test/auto-launch-overlays.test.ts` passes alongside all existing `test/discover.test.ts` tests.
