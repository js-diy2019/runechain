# M6 Chromium gameplay soak — synthetic sample

Command (requires Chromium and its platform libraries):

```sh
RUNE_GAMEPLAY_SOAK=1 RUNE_GAMEPLAY_SOAK_RUNS=60 npx playwright test e2e/gameplay-soak.spec.ts
```

Result: **60 complete golden replays passed in one browser page**, approximately 8.8 minutes, 86 gameplay commands per run (5,160 total). Each run ended in victory with the expected SHA-256 save hash `8bbc79dc8e5c1770e9595692d907f66498caeb22604d564c80c2b87e5b9522ea`. The test observed no browser `pageerror` or console-error messages. Animations were instant and audio was muted; each run used the same fixed seed and commands. It does not cover varying play paths, audio, real devices, or long unattended use.

Chromium DevTools Protocol post-GC JavaScript heap samples after runs 1/10/20/30/40/50/60 (bytes): 5,630,416 / 6,404,600 / 6,445,424 / 6,504,808 / 6,372,504 / 6,412,340 / 6,473,420. These are snapshots, not total browser memory or proof of absence of leaks. The separate balance simulation and some tests shared CPU during part of this sample; runtime is not a performance benchmark. Browser executable and NSS/NSPR were temporary sandbox installations. The full output was inspected when the test finished; this summary records the key observations.
