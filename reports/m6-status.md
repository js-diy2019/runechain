# M6 beta status — work in progress

M4 and M5 acceptance are still open. Starting M6 does not certify earlier gates. No balance or accessibility lock is claimed.

## Balance experiment

The following command completed with exit code 0:

```sh
npm run simulate:v2 -- --runs 334 --difficulties all --archetypes all --seed m6-beta --json reports/m6-simulation-matrix.json --csv reports/m6-simulation-matrix.csv
```

The report covers 22,044 runs, or 2,004 per difficulty: 334 seed strings per difficulty shared across six heuristic strategies. Those are not 2,004 independent seeds per difficulty. No violations were detected by the implemented checks. Aggregate win rates for difficulties 0–10 were 63.2%, 57.0%, 52.2%, 46.3%, 37.6%, 33.4%, 25.5%, 23.1%, 19.2%, 13.3% and 9.9%. The engraver strategy won 47.3% at difficulty 0 and 2.7% at difficulty 10; survival won 73.7% and 14.4%, respectively. See the JSON/CSV for all cells and metrics. Heuristic results do not establish optimal-play balance or satisfy acceptance targets by themselves. Configuration is still provisional.

A second distinct-seed matrix (`reports/m6-distinct-simulation.{json,csv}`) also completed with exit code 0 and no detected invariant violations. It covers 2,004 distinct seed strings per difficulty (334 per strategy); this is still deterministic, stratified heuristic sampling rather than a random independent sample or balance lock. All 22,044 sampled strings mapped to distinct initial RNG states. Aggregate difficulty 0–10 win rates were 65.1%, 60.4%, 53.1%, 45.0%, 36.0%, 32.3%, 27.4%, 21.3%, 17.8%, 14.3% and 9.7%. Config was unchanged; the source fingerprint changed with simulator tooling. See `BALANCE_CHANGELOG.md` for details.

## Verification so far

- 158 unit tests in 24 files passed; jsdom canvas and React Suspense `act` warnings remain.
- 24 Chromium Playwright tests passed, including representative axe audits, keyboard behavior and storage failure scenarios. One golden victory replay used only Tab and Enter after loading a seeded save, with reloads in event, map, rest, treasure, combat, reward and bonus-relic phases; its saved state hash remained unchanged. At 320 px, map, event and combat were axe-checked and the chain region was keyboard-scrollable. Some states are constructed fixtures. Browser and NSS/NSPR libraries were temporary sandbox installations.
- Each of the 86 golden replay checkpoints round-tripped through v4 save/load with identical next-command state and events; generated shop and engraving cases were also checked. `npm run verify:saves -- --runs-per-cell 25 --seed m6-continuity --json reports/m6-save-continuity.json` completed 1,650 deterministic bot runs and 145,895 checkpoints across all difficulties and strategies with zero detected violations. This tests v4 generated traces and implemented checks, not every possible state or authentic historical migration.
- Chromium touch/reduced-motion emulation passed an axe check and combat interaction at 320 px. A separate 320 px test doubled CSS text size and checked control reflow, full axe with forced colors off, and computed forced-color/focus behavior. Axe contrast was not used under forced colors because it reported authored foreground values rather than Chromium’s actual computed system colors. These checks do not replace real touch-device, browser-zoom or assistive-technology review.
- Production build, implemented content validator checks and `git diff --check` passed. Content validation is sampled/provisional, not a comprehensive reachability or balance proof.
- `m6-lighthouse-mobile-diagnostics.json` records a production start-screen run before the latest keyboard and storage changes using Lighthouse 12.8.2, mobile emulation and simulated throttling. Its four category scores were 100; FCP/LCP 1.2 s, TBT 0 ms and CLS 0. Lighthouse noted render-blocking resources and unused JavaScript. This is not real-device, in-game, repeatability or soak evidence. The earlier sample in `m6-lighthouse-mobile.json` ran while the balance simulation shared CPU.
- `RUNE_SOAK=1 npx playwright test e2e/soak.spec.ts`: 100 reload/continue/deck-dialog cycles passed in Chromium with unchanged saved state and no page/console errors. Post-GC heap at cycles 1/25/50/75/100 was 4,611,888 / 6,728,312 / 6,724,776 / 6,732,588 / 6,730,652 bytes. This is a roughly 24-second synthetic browser sample, not a long-duration gameplay soak or proof of no leaks.
- Existing corrupt or partly invalid history is retained instead of overwritten when a run ends; the failure is surfaced while the independent run save still succeeds in the tested case.
- A 60-run fixed-seed browser gameplay soak passed in one page (~8.8 minutes; 5,160 commands) with consistent final save hashes and no page/console errors. Post-GC heap samples and limits are recorded in `m6-gameplay-soak.md`; this muted instant-presentation synthetic run is not a full real-device or audio soak.
- Local aggregate diagnostics are opt-in for the current session only, with stop and clear controls and no network transport. Automated tests cover consent, reload reset, clearing, unreadable storage, and gameplay-save parity with collection on/off. Remote telemetry is not implemented.

## Gates still open

- Review strategy disparities and other completed matrix metrics, define and meet acceptance targets, and lock balance only with adequate independent and human-play evidence.
- Comprehensive keyboard, assistive-technology and screen-reader review; full WCAG AA conformance; real devices and cross-browser coverage.
- Broader storage/migration robustness, performance and long-run gameplay soak testing, any required remote opt-in telemetry, and QA.
- Resolve the M4/M5 acceptance work and prior presentation/audio, content-reachability and softlock limitations.

Do not start M7 or create an M6 completion tag until the applicable acceptance gates pass.

A non-executed human/device test protocol is available in `m6-manual-qa.md`. Its checkboxes are not pass claims.
