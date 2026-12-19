# M6 manual QA protocol — not yet executed

This is a checklist for the outstanding human/device gates, **not a pass report**. Record the tested commit, build command, date, tester, device/OS, browser version, assistive technology and settings with each result. Use test seeds only; do not include private data in shared evidence. A failure should include reproducible steps, expected/actual behavior and severity. Do not mark M6 accepted based on automation alone.

## Keyboard and screen readers

- [ ] On desktop, navigate from the start screen through settings, help, map, event, combat, reward, shop, rest, treasure, engraving and the end-of-run screen using only a keyboard. Verify visible focus, reading order, labels, all interactions and no keyboard trap.
- [ ] Check deck/engraving/removal dialogs: initial focus, Tab and Shift+Tab containment, Escape, and focus restoration when the opener remains available.
- [ ] With a screen reader on a supported desktop browser, check tile pip/element/engraving/Blight names, map-node descriptions and connections, selected enemy and intent, disabled actions, notices, and updates in combat. Verify that announcements remain understandable and do not overwhelm the player.
- [ ] Repeat relevant checks with OS/browser zoom, large text and reduced motion. Verify reflow, scrolling, contrast and that information is not lost or conveyed by color alone. Automated axe checks are supporting evidence, not a WCAG AA audit.

## Browsers, devices and storage

- [ ] Exercise current supported desktop browsers using their actual engines, recording versions and failures. Chromium emulation is not Firefox or WebKit evidence.
- [ ] Exercise real touch devices at small and large sizes, portrait and landscape, including text scaling, tap accuracy, map/chain scrolling, orientation changes, and background/resume. Simulated touch is not real-device evidence.
- [ ] Check mute, volume, reduced-motion, animation speed, shortcut preferences and audio startup after real pointer/keyboard gestures on each supported platform; check no delayed or overlapping presentation blocks interaction.
- [ ] Verify new run, save/reload/continue, history and settings migrations using backed-up authentic old records where available. In a disposable browser profile, test denied storage, quota exhaustion, corrupt/unsupported data, and interrupted migration without destroying the original data. Record what was retained and what could not be saved.

## Balance and performance

- [ ] Record the agreed balance acceptance criteria and test the current immutable rules/config fingerprint against them; inspect all difficulty/archetype results, outliers and invariants rather than aggregate win rates alone.
- [ ] Run and document human playtests across difficulties and strategies, including unexpected stalls, difficulty spikes and recovery. Bot simulations are not evidence of optimal human play.
- [ ] Run repeated production-build Lighthouse measurements and actual in-game performance checks on target devices; record measured budgets and variance, not just one start-screen score.
- [ ] Perform a long-duration gameplay soak including combat, map/reward transitions, audio, storage and visibility changes. Record duration, memory over time, errors and whether observations are bounded. A fixed-seed repeated browser test is supporting evidence, not a substitute.

## Diagnostics and milestone decision

- [ ] Confirm diagnostics are off without consent, the in-run stop and clear functions work, the displayed privacy description matches actual collection and no unapproved network transmission occurs. Remote telemetry is not implemented; do not claim it is operational.
- [ ] Review M4/M5 open gates, reachability/softlock and audio/visual limitations, failures and regressions. Record owners, disposition and evidence for each before accepting M6.
- [ ] Once all required gates actually pass, record a signed-off milestone summary, commit and create the requested tag. Until then, keep M6 marked in progress and do not start M7.
