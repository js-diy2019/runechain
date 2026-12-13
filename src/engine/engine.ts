import { CONFIG } from "./config";
import { createRngState, nextInt, shuffle } from "./rng";
import { generateTile } from "./tiles";
import { orientTile, placeTile } from "./chain";
import {
  applyFireReactionBonus,
  applyFrostBlockBonus,
  applyTileDamageBonus,
  RELIC_DEFS,
} from "./relics";
import { createEnemy } from "./enemies";
import type { GameEvent } from "./events";
import type {
  Element,
  End,
  GameCommand,
  RewardChoice,
  RunState,
  Tile,
} from "./types";

export interface CommandResult {
  state: RunState;
  events: GameEvent[];
}

function cloneState(state: RunState): RunState {
  // RunState is JSON-serializable by design, so this is a safe deep clone.
  return JSON.parse(JSON.stringify(state)) as RunState;
}

function reject(events: GameEvent[], command: string, reason: string): void {
  events.push({ type: "COMMAND_REJECTED", command, reason });
}

/** Create a fresh run: generate + shuffle the starting deck, draw the opening hand. */
export function createRun(seed: string): RunState {
  let rngState = createRngState(seed);
  let nextTileId = 1;

  const collection: Tile[] = [];
  for (let i = 0; i < CONFIG.startingDeckSize; i++) {
    const generated = generateTile(rngState, `tile-${nextTileId}`);
    nextTileId += 1;
    rngState = generated.state;
    collection.push(generated.tile);
  }

  const shuffled = shuffle(rngState, collection);
  rngState = shuffled.state;
  const deck = [...shuffled.items];

  const hand: Tile[] = [];
  for (let i = 0; i < CONFIG.handSize && deck.length > 0; i++) {
    const tile = deck.pop();
    if (tile) {
      hand.push(tile);
    }
  }

  const enemy = createEnemy(0);
  return {
    version: 1,
    seed,
    rngState,
    nextTileId,
    phase: "combat",
    player: { hp: CONFIG.playerMaxHp, maxHp: CONFIG.playerMaxHp, block: 0 },
    enemy: {
      name: enemy.name,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      attack: enemy.attack,
      burnStacks: 0,
    },
    combatIndex: 0,
    turn: 1,
    collection,
    deck,
    hand,
    discard: [],
    chain: [],
    relics: [],
    rewardChoices: [],
    discardedThisTurn: false,
    log: [],
  };
}

/**
 * Execute one command against a state. Pure: the input state is never mutated.
 * Invalid commands leave the state untouched and produce a COMMAND_REJECTED event.
 */
export function executeCommand(state: RunState, command: GameCommand): CommandResult {
  if (command.type === "START_RUN" || command.type === "RESTART_RUN") {
    const fresh = createRun(command.seed);
    const events: GameEvent[] = [
      { type: "RUN_STARTED", seed: command.seed },
      {
        type: "COMBAT_STARTED",
        enemyName: fresh.enemy.name,
        enemyHp: fresh.enemy.hp,
        enemyAttack: fresh.enemy.attack,
        combatIndex: 0,
      },
    ];
    fresh.log = [...events];
    return { state: fresh, events };
  }

  const next = cloneState(state);
  const events: GameEvent[] = [];

  switch (command.type) {
    case "PLAY_TILE":
      playTile(next, command.tileId, command.end, events);
      break;
    case "DISCARD_TILE":
      discardTile(next, command.tileId, events);
      break;
    case "END_TURN":
      endTurn(next, events);
      break;
    case "CHOOSE_REWARD":
      chooseReward(next, command.rewardId, events);
      break;
  }

  if (events.some((event) => event.type === "COMMAND_REJECTED")) {
    // Handlers validate before mutating, so `next` is untouched; return the original.
    return { state, events };
  }

  next.enemy.hp = Math.max(0, next.enemy.hp);
  next.player.hp = Math.max(0, next.player.hp);
  next.log = [...next.log, ...events].slice(-CONFIG.logCap);
  return { state: next, events };
}

function playTile(state: RunState, tileId: string, end: End, events: GameEvent[]): void {
  if (state.phase !== "combat") {
    reject(events, "PLAY_TILE", `Cannot play tiles during phase "${state.phase}".`);
    return;
  }
  const handIndex = state.hand.findIndex((tile) => tile.id === tileId);
  if (handIndex === -1) {
    reject(events, "PLAY_TILE", "Tile is not in hand.");
    return;
  }
  const tile = state.hand[handIndex];
  const placed = orientTile(state.chain, tile, end);
  if (!placed) {
    reject(events, "PLAY_TILE", "Tile does not match that end of the chain.");
    return;
  }

  const isFirstTile = state.chain.length === 0;
  const touchingChainHalf = isFirstTile
    ? null
    : end === "left"
      ? state.chain[0].left
      : state.chain[state.chain.length - 1].right;
  const touchingPlacedHalf = end === "left" ? placed.right : placed.left;

  state.hand.splice(handIndex, 1);
  state.chain = placeTile(state.chain, placed, end);

  // Damage = sum of pips + chain length after placement (relic modifiers apply).
  let damage = tile.a.pips + tile.b.pips + state.chain.length;
  damage = applyTileDamageBonus(state.relics, tile, damage);
  state.enemy.hp -= damage;
  events.push({
    type: "TILE_PLAYED",
    tileId,
    end,
    damage,
    chainLength: state.chain.length,
  });
  events.push({ type: "ENEMY_DAMAGED", amount: damage, source: "tile" });

  // Element reaction: the touching halves share a non-neutral element.
  // The first tile of a combat never triggers a reaction.
  if (
    !isFirstTile &&
    touchingChainHalf !== null &&
    touchingChainHalf.element !== "neutral" &&
    touchingChainHalf.element === touchingPlacedHalf.element
  ) {
    resolveReaction(state, touchingChainHalf.element, events);
  }

  resolveCombatEnd(state, events);
}

function resolveReaction(
  state: RunState,
  element: Exclude<Element, "neutral">,
  events: GameEvent[],
): void {
  events.push({ type: "REACTION", element });
  switch (element) {
    case "fire": {
      const damage = applyFireReactionBonus(state.relics, CONFIG.fireReactionDamage);
      state.enemy.hp -= damage;
      events.push({ type: "ENEMY_DAMAGED", amount: damage, source: "fire reaction" });
      state.enemy.burnStacks += CONFIG.fireBurnStacks;
      events.push({ type: "BURN_APPLIED", stacks: state.enemy.burnStacks });
      break;
    }
    case "frost": {
      const block = applyFrostBlockBonus(state.relics, CONFIG.frostBlock);
      state.player.block += block;
      events.push({ type: "BLOCK_GAINED", amount: block });
      break;
    }
    case "arcane": {
      drawTiles(state, 1, events);
      break;
    }
    case "void": {
      state.enemy.hp -= CONFIG.voidReactionDamage;
      events.push({
        type: "ENEMY_DAMAGED",
        amount: CONFIG.voidReactionDamage,
        source: "void reaction",
      });
      state.player.hp -= CONFIG.voidSelfDamage;
      events.push({
        type: "PLAYER_DAMAGED",
        amount: CONFIG.voidSelfDamage,
        source: "void reaction",
      });
      break;
    }
  }
}

function discardTile(state: RunState, tileId: string, events: GameEvent[]): void {
  if (state.phase !== "combat") {
    reject(events, "DISCARD_TILE", `Cannot discard during phase "${state.phase}".`);
    return;
  }
  if (state.discardedThisTurn) {
    reject(events, "DISCARD_TILE", "You may only discard once per turn.");
    return;
  }
  const handIndex = state.hand.findIndex((tile) => tile.id === tileId);
  if (handIndex === -1) {
    reject(events, "DISCARD_TILE", "Tile is not in hand.");
    return;
  }
  const [tile] = state.hand.splice(handIndex, 1);
  state.discard.push(tile);
  state.discardedThisTurn = true;
  events.push({ type: "TILE_DISCARDED", tileId });
  drawTiles(state, 1, events);
}

function endTurn(state: RunState, events: GameEvent[]): void {
  if (state.phase !== "combat") {
    reject(events, "END_TURN", `Cannot end the turn during phase "${state.phase}".`);
    return;
  }

  // 1. Burn ticks at the start of the enemy turn, then decreases by 1.
  if (state.enemy.burnStacks > 0) {
    const damage = state.enemy.burnStacks * CONFIG.burnDamagePerStack;
    state.enemy.hp -= damage;
    state.enemy.burnStacks = Math.max(0, state.enemy.burnStacks - CONFIG.burnDecay);
    events.push({
      type: "BURN_TICKED",
      damage,
      remainingStacks: state.enemy.burnStacks,
    });
    if (state.enemy.hp <= 0) {
      // The enemy died to Burn: it does not get to attack.
      resolveCombatEnd(state, events);
      return;
    }
  }

  // 2. The enemy attacks; Block absorbs damage first, then resets to 0.
  const attack = state.enemy.attack;
  const blocked = Math.min(state.player.block, attack);
  const damage = attack - blocked;
  state.player.block = 0;
  state.player.hp -= damage;
  events.push({ type: "ENEMY_ATTACKED", attack, blocked, damage });
  if (state.player.hp <= 0) {
    resolveCombatEnd(state, events);
    return;
  }

  // 3. New turn: counter +1, draw back up to hand size.
  state.turn += 1;
  events.push({ type: "TURN_ENDED", turn: state.turn });
  const toDraw = CONFIG.handSize - state.hand.length;
  if (toDraw > 0) {
    drawTiles(state, toDraw, events);
  }
  state.discardedThisTurn = false;
}

function chooseReward(state: RunState, rewardId: string, events: GameEvent[]): void {
  if (state.phase !== "reward") {
    reject(events, "CHOOSE_REWARD", `No reward to choose during phase "${state.phase}".`);
    return;
  }
  const choice = state.rewardChoices.find((c) => c.id === rewardId);
  if (!choice) {
    reject(events, "CHOOSE_REWARD", "Unknown reward choice.");
    return;
  }

  if (choice.kind === "relic" && !choice.relicId) {
    reject(events, "CHOOSE_REWARD", "All relics are already owned.");
    return;
  }

  if (choice.kind === "tile") {
    const generated = generateTile(state.rngState, `tile-${state.nextTileId}`);
    state.nextTileId += 1;
    state.rngState = generated.state;
    state.collection.push(generated.tile);
  } else if (choice.kind === "heal") {
    state.player.hp = Math.min(
      state.player.maxHp,
      state.player.hp + CONFIG.healRewardAmount,
    );
  } else if (choice.kind === "relic" && choice.relicId) {
    if (!state.relics.includes(choice.relicId)) {
      state.relics.push(choice.relicId);
    }
  }

  events.push({ type: "REWARD_CHOSEN", rewardId, kind: choice.kind });
  startNextCombat(state, events);
}

function startNextCombat(state: RunState, events: GameEvent[]): void {
  state.combatIndex += 1;
  const enemy = createEnemy(state.combatIndex);
  state.enemy = {
    name: enemy.name,
    hp: enemy.hp,
    maxHp: enemy.maxHp,
    attack: enemy.attack,
    burnStacks: 0,
  };
  state.player.block = 0;
  state.turn = 1;
  state.chain = [];
  state.discard = [];
  const shuffled = shuffle(state.rngState, state.collection);
  state.rngState = shuffled.state;
  state.deck = [...shuffled.items];
  state.hand = [];
  state.rewardChoices = [];
  state.discardedThisTurn = false;
  state.phase = "combat";
  drawTiles(state, CONFIG.handSize, events);
  events.push({
    type: "COMBAT_STARTED",
    enemyName: enemy.name,
    enemyHp: enemy.hp,
    enemyAttack: enemy.attack,
    combatIndex: state.combatIndex,
  });
}

function resolveCombatEnd(state: RunState, events: GameEvent[]): void {
  // Player death takes precedence: if Void self-damage kills the player on the
  // same tile that kills the enemy, the run is a defeat (see DECISIONS.md).
  if (state.player.hp <= 0) {
    state.phase = "defeat";
    events.push({ type: "PLAYER_DIED" });
    return;
  }
  if (state.enemy.hp <= 0) {
    state.phase = "reward";
    events.push({ type: "ENEMY_DIED", enemyName: state.enemy.name });
    generateRewards(state, events);
  }
}

function generateRewards(state: RunState, events: GameEvent[]): void {
  const choices: RewardChoice[] = [
    {
      id: "reward-tile",
      kind: "tile",
      label: "New Tile",
      description: "Add a random new tile to your deck.",
    },
    {
      id: "reward-heal",
      kind: "heal",
      label: "Heal",
      description: `Restore ${CONFIG.healRewardAmount} HP.`,
    },
  ];

  const unowned = RELIC_DEFS.filter((def) => !state.relics.includes(def.id));
  if (unowned.length > 0) {
    const pick = nextInt(state.rngState, 0, unowned.length - 1);
    state.rngState = pick.state;
    const relic = unowned[pick.value];
    choices.push({
      id: "reward-relic",
      kind: "relic",
      label: relic.name,
      description: relic.description,
      relicId: relic.id,
    });
  } else {
    // Preserve the three categories, but do not grant duplicate relics.
    choices.push({
      id: "reward-relic",
      kind: "relic",
      label: "All relics owned",
      description: "No unowned relics remain.",
    });
  }

  state.rewardChoices = choices;
  events.push({ type: "REWARD_OFFERED", choices });
}

/** Draw up to `count` tiles, reshuffling the discard pile when the deck runs out. */
function drawTiles(state: RunState, count: number, events: GameEvent[]): void {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (state.deck.length === 0) {
      if (state.discard.length === 0) {
        break;
      }
      const reshuffled = shuffle(state.rngState, state.discard);
      state.rngState = reshuffled.state;
      state.deck = [...reshuffled.items];
      state.discard = [];
    }
    const tile = state.deck.pop();
    if (!tile) {
      break;
    }
    state.hand.push(tile);
    drawn += 1;
  }
  if (drawn > 0) {
    events.push({ type: "TILE_DRAWN", count: drawn });
  }
}
