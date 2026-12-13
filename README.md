# Runechain — Milestone 2

A browser-only, seeded roguelike domino-chain deckbuilder. Travel across three floors of branching encounters, build your deck and relics, and defeat the three bosses. No account or server is needed.

## Install, run, and verify

Requires Node.js 22.12–22.x, 24.x, or 26+ and npm.

```sh
npm install
npm run dev
npm test
npm run build
```

Open the URL printed by Vite. For a production preview use `npm run preview`.

## Controls and screens

- Enter a seed or use the random default, then **Start new run**. **Continue saved run** resumes the local save.
- On the map, choose a highlighted node. The `→` row labels beneath each node list its connections. Columns advance left to right; the last node on each floor is a boss. B = battle, E = elite, S = shop, R = rest, T = treasure.
- In combat select a tile, then click a highlighted left or right chain end. The engine auto-orients it. Play as many as fit, discard a selected tile once per turn, or end the turn. The intent is shown before the enemy acts.
- In a shop click an affordable offer, or leave. At a rest site choose heal or remove. The persistent **Deck** button opens the collection; the shop and rest removal buttons open it in removal mode. At treasure and bonus relic screens choose an offered relic. At least five tiles must remain.
- After every command the game saves to `runechain.save.v2` in localStorage. Refresh and choose Continue. A v1 save at `runechain.save.v1` is migrated automatically; invalid saves are cleared with a message. Starting/restarting replaces the v2 save. Storage is specific to the browser and origin and can be cleared or unavailable.

## Rules

- Start with 50 HP, 12 seeded random tiles and five in hand. Each half has 0–6 pips and an independently weighted element. One node is chosen in each of five columns per floor, followed by the boss. Floor 2–3 add elites.
- A tile matches an open end by pips. Its damage equals its pip sum plus chain length after placement plus permanent Strength, with relic modifiers. Matching non-neutral touching elements react: Fire adds 3 damage and 1 Burn; Frost grants 3 Block; Arcane draws 1; Void adds 5 damage and costs 1 HP. The first tile never reacts. Burn deals 2 damage per stack before the attack, then loses a stack. Block absorbs the attack and then expires.
- Battle wins award 25 + 5 × previous combat wins gold; elites award 60, bosses 120. Each also offers a new random tile, healing 10 HP, or a random unowned relic. Elites and bosses additionally offer a separate choice of up to two unowned relics. Bosses change their attack pattern at half HP and award a 20% max-HP heal after their rewards. The third boss ends the run in victory.
- Shop offers are single-use per visit: tile 30g, relic 100g, tile removal 75g, heal 25 HP for 40g. Rest offers one 30% max-HP heal or a removal. Treasure offers up to two unowned relics. Healing is capped at maximum HP.
- There are 8 regular enemies, 3 elites, 3 bosses, and 12 relics. Bosses telegraph their current attack and change phase at 50% HP. The Void Hunter also telegraphs its Strength gift.

See `DECISIONS.md` for event ordering and edge cases, including simultaneous player/enemy death and exhausted relic pools.

## Structure and testing

- `src/engine/`: headless TypeScript rules, commands, seeded RNG, map, definitions, events and save serialization. `config.ts` holds balance values.
- `src/engine/__tests__/`: placement, combat, economy, migration, map, relic and deterministic replay tests. `golden-replay.json` is a fixed three-floor winning command sequence.
- `src/ui/`: React screens and browser storage; `src/styles.css`: plain CSS. The UI displays engine state and events, not its own damage calculations.
- The test suite also exercises the winning replay through the React interface in a simulated browser.

## Limitations

This is a rules prototype with one local save, simple visuals and limited accessibility. Runs and balance have not been broadly playtested across seeds. There is no backend, cross-device sync, final art, sound, meta-progression, account, or save editing protection. Browser storage may be unavailable. Milestone 3 should focus on balance/playtesting, accessibility and presentation after scope is agreed.
