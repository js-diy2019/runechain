# Runechain — Milestone 4 in progress

A browser-only seeded roguelike domino-chain deckbuilder. Choose a path through three floors, upgrade tiles, collect relics, and defeat the bosses. No account or backend is needed.

## Install, run, test, simulate

Requires Node.js 22.12–22.x, 24.x, or 26+ and npm.

```sh
npm install
npm run dev
npm test
npx playwright install chromium  # install a browser and system dependencies first
npm run test:e2e
npm run build
npm run validate:content    # checks implemented content constraints; not a balance lock
npm run simulate             # 500 seeded bot runs
npm run simulate -- 2000     # override legacy run count
npm run simulate:v2 -- --runs 20 --difficulties all --archetypes all --seed example
# Optional: --json reports/report.json --csv reports/report.csv
```

Open the Vite URL. `npm run preview` serves a production build. The headless simulator uses the same engine, cycles ascension levels 0–10, prefers immediate tile damage and reactions, buys shop tiles above 60 gold, and heals at rest below 40% HP. It prints overall/per-level wins, averages, reward/relic counts, turns and invariant violations. Simulator v2 runs six deterministic strategies across a selectable difficulty matrix and can write JSON/CSV reports. Neither simulator is a measure of optimal play; balance is not yet accepted.

## Controls and screens

- Enter a seed, choose an unlocked Ascension, and start; Continue resumes the local run. History displays the latest 50 runs; its **Use seed** button fills the start screen. Copy seed uses the clipboard and falls back to a selectable field. Settings includes large text, reduced motion, animation speed, music and SFX levels, and mute. Learn to play opens a scripted, isolated tutorial; it can be skipped or replayed. Skip animations flushes the presentation queue.
- Choose a highlighted map node. Its `→` row labels list its connections. B = battle, E = elite, S = shop, R = rest, T = treasure, ? = event; the last node is a boss.
- Click a tile then a highlighted chain end. Alternatively, use **Tab/Shift+Tab** to navigate, **Enter/Space** to activate, **Left/Right arrows** within the hand or chain ends, **E** to end turn and **D** to discard a selected tile. The engine orients tiles. The chain scrolls internally.
- Deck opens the collection; shop/rest removal opens it in removal mode. The dialog confines keyboard focus, closes with Escape, and returns focus to its opener. The engraving reward opens a tile selector, followed by two seeded engraving options. Expand the rules/engraving guides, relics and node descriptions for click/tap explanations; element names and shapes accompany color. The combat log expands and scrolls through the last 20 events.
- Saves use `runechain.save.v4`; existing v1, v2, and v3 saves are migrated. Invalid saves are quarantined with a visible warning when storage permits. Settings (`runechain.settings.v2`, migrated from v1), history (`runechain.history.v1`), and the small duration/session record (`runechain.session.v1`) are separate from the run. Browser storage is origin/device specific and may be unavailable or cleared.

## M5 content alpha in progress

Eight Blight tile definitions and their play, discard, save and removal behavior are implemented, and data-driven enemy defeat effects and event choices can add them to normal runs. Unplayable Blights occupy hand slots; playable Blights inflict HP costs and/or reduce their own chain bonus. Shop and rest removal retain the existing minimum deck size. Normal encounters now generate one to three enemies, with target controls and deterministic turn order. Rewards, shops and treasure use provisional rarity-weighted relic offers; boss relics are restricted to boss rewards. Twenty seeded event definitions offer choices with explicit conditions, costs and effects; every event has a safe exit. The current catalog contains 24 regular enemies, 8 elites, 6 bosses, 42 relics and 10 engravings. See `DECISIONS.md` and `BALANCE_CHANGELOG.md` for provisional rules and values.

## Rules

- Begin with 50 HP, 12 seeded random tiles and a five-tile hand. Each half has 0–6 pips and a weighted element. Choose one of three rows in each of five connected columns per floor, followed by a boss. Floor 2–3 add elites.
- A tile normally matches an exposed pip. Damage is pip sum + new chain length + permanent Strength, less any Weakness, with modifiers. Matching non-neutral touching elements react: ▲ Fire +3 damage and 1 Burn; ■ Frost +3 Block; ◆ Arcane draws 1; ● Void +5 damage and costs 1 HP. ⬡ Neutral has no reaction. The first tile never reacts. Burn deals 2 damage per stack before the attack, then loses a stack; Block absorbs the attack then expires. If no unplayed tile can connect to either end, ending the enemy turn recycles the chain into the discard pile. Weakness reduces the next tile's damage and is then cleared.
- **Engravings:** Sharpened adds 3 tile damage; Kindled makes both halves Fire for reactions; Gilded gives 10 gold when played; Echo repeats a reaction at half effect, rounded down; Wild fits either end even without a pip match. Frostbound, Arcanist and Voidbound change reaction elements; Warded grants 2 Block and Mending heals 1 HP when played. At most one engraving per tile. Details and stacking are in `DECISIONS.md`.
- Battle wins award 25 + 5 × previous victories gold; elites 60 and bosses 120. Choose a tile, heal 10, unowned relic, or engraving. Elites/bosses additionally offer an unowned relic choice. Bosses switch attack patterns at half HP; after rewards, heal 20% of max HP and advance. The third boss wins the run.
- Shops sell single-use tile (30g), relic (100g), removal (75g), and heal 25 (40g). Rest offers one heal of 30% max HP or a removal; treasure offers up to two unowned relics. At least five tiles, including one playable tile, must remain. Healing is capped.
- Each victory unlocks the next Ascension up to 10. Level N multiplies enemy HP by `1 + 0.05 × N` and attack by `1 + 0.025 × N`; rewards are unchanged.

## Structure

- `src/engine/`: headless rules, commands, map, definitions, config, PRNG, events, migrations and tests.
- `src/ui/`: React screens, isolated tutorial, independent settings/history storage and accessible controls; `src/styles.css` is plain CSS.
- `src/presentation/`: exhaustive event mapping, cancellable animation queue, lazy procedural audio. `ART_DIRECTION.md` describes the visual approach.
- `src/tools/simulate.ts` and `simulate-v2.ts`: deterministic bots, invariant checks and matrix reporting; `reports/` contains the latest M5 diagnostic.
- `src/engine/__tests__/golden-replay.json`: fixed winning command sequence checked by engine and simulated UI tests. Rule decisions are in `DECISIONS.md`.

## Limitations

Milestone 4, M5 content alpha, and subsequent accessibility hardening are in progress. Five Chromium E2E tests passed in the sandbox using locally built NSS/NSPR libraries; Lighthouse and real-device checks remain unverified. This is not a finished art or audio pass; real-device, audio, accessibility and balance playtesting remain. The simulator is not an optimal-play model. The validator samples generated maps and uses provisional difficulty-zero encounter budgets; a pass does not establish full reachability, visual quality, or balance acceptance. Browser storage can be unavailable. There is no backend, cross-device sync, account or save editing protection.
