# Runechain — Milestone 1

A browser-only rules prototype of a seeded, domino-chain deckbuilder. No backend or account is required.

## Install and run

Requires Node.js 22.12–22.x, 24.x, or 26+ and npm.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. To validate or make a production build:

```sh
npm test
npm run build
npm run preview
```

## Playing

Enter a seed or accept the random default and start a new run. Select a tile in your hand, then click a highlighted left or right end of the chain. The engine automatically orients the tile; the first tile fits either end. You may play as many tiles as fit. Discard a selected tile and draw a replacement once per turn, or end the turn. Played tiles remain in the chain until combat ends; the discard pile is shuffled into the draw pile when needed. The log reports engine-computed damage and other events.

The game automatically saves each command in browser localStorage under `runechain.save.v1`. Refresh and select **Continue saved run**. Starting or restarting replaces that save. Browser storage can be unavailable, cleared, or limited to the current origin/device; a warning appears if saving fails.

## Rules

- Start at 50 HP with 12 seeded random tiles and a five-tile hand. Each half has 0–6 pips and a weighted random element. Enemies start at 35 HP / 6 attack and gain 10 HP / 1 attack per victory.
- Later tiles must match the open end's pips. Damage is the sum of the tile's pips plus the chain length after placement.
- If the touching halves share a non-neutral element: Fire adds 3 damage and 1 Burn; Frost grants 3 Block; Arcane draws 1; Void adds 5 damage and costs 1 HP. The first tile never reacts. Burn deals 2 per stack before the enemy attacks, then loses 1 stack. Block absorbs the attack, then expires.
- Cinder Crown adds 3 Fire reaction damage; Frost Heart adds 2 Frost Block; Heavy Pips adds 2 tile damage for a tile containing a 6.
- Victory offers a random new tile, 10 HP (capped at maximum), or a random unowned relic. The next combat has a fresh shuffled deck and empty chain. When all three relics are owned, that choice is unavailable. Defeat allows a restart.

## Project structure

- `src/engine/`: framework-independent state, commands, RNG, rules, events, and save serialization.
- `src/engine/__tests__/`: Vitest rules, placement, relic, RNG, and save tests.
- `src/ui/`: React screen and components; it sends commands and owns browser storage.
- `src/styles.css`: plain CSS; `DECISIONS.md`: resolved ambiguities.

## Limitations

This is a local, single-save rules prototype: there is no migration from other save versions, account, backend, map, shop, meta-progression, sound, final art, or mobile app. It does not attempt to prevent local save editing. See `DECISIONS.md` for edge cases and Milestone 2 candidates.
