import { ENGRAVINGS, getEngraving } from "./engravings";
import { CONFIG } from "./config";
import { createRngState, nextInt, shuffle } from "./rng";
import { generateTile } from "./tiles";
import { orientTile, placeTile } from "./chain";
import {
  applyFireReactionBonus,
  applyFrostBlockBonus,
  applyTileDamageBonus,
  RELIC_DEFS,
  getTriggers,
  type RelicTrigger,
} from "./relics";
import { createEnemy, ENEMY_DEFS, makeEnemy, updateIntent } from "./enemies";
import { generateMap, legalMapNodes } from "./map";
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
export function createRun(seed: string, difficulty = 0): RunState {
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
  const generatedMap = generateMap(rngState, 1);
  rngState = generatedMap.rngState;
  return {
    version: 3,
    difficulty, engravingChoices: [],
    seed,
    rngState,
    nextTileId,
    phase: "map",
    player: { hp: CONFIG.playerMaxHp, maxHp: CONFIG.playerMaxHp, block: 0, strength: 0 },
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
    floor: 1, floorsCleared: 0, gold: 0, goldEarned: 0, enemiesKilled: 0,
    map: generatedMap.map, currentNodeId: null, relicChoices: [], shopOffers: [],
    log: [],
  };
}

/**
 * Execute one command against a state. Pure: the input state is never mutated.
 * Invalid commands leave the state untouched and produce a COMMAND_REJECTED event.
 */
export function executeCommand(state: RunState, command: GameCommand, unlockedDifficulty = 0): CommandResult {
  if (command.type === "START_RUN" || command.type === "RESTART_RUN") {
    const difficulty = command.difficulty ?? (command.type === "RESTART_RUN" ? state.difficulty : 0);
    if (!Number.isInteger(difficulty) || difficulty < 0 || difficulty > CONFIG.maxDifficulty || difficulty > unlockedDifficulty) return {state, events:[{type:"COMMAND_REJECTED",command:command.type,reason:"Difficulty is locked."}]};
    const fresh = createRun(command.seed, difficulty);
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
    events.pop(); // A new run begins on the map.
    fresh.log = [...events];
    return { state: fresh, events };
  }

  const next = cloneState(state);
  const events: GameEvent[] = [];

  switch (command.type) {
    case "ENGRAVE_TILE": engraveTile(next, command.tileId, command.engravingId, events); break;
    case "PLAY_TILE":
      playTile(next, command.tileId, command.end, events);
      break;
    case "DISCARD_TILE":
      discardTile(next, command.tileId, events);
      break;
    case "END_TURN":
      endTurn(next, events);
      break;
    case "CHOOSE_MAP_NODE": chooseMapNode(next, command.nodeId, events); break;
    case "BUY_SHOP_ITEM": buyShopItem(next, command.offerId, command.tileId, events); break;
    case "LEAVE_SHOP":
      if (next.phase !== "shop") reject(events, command.type, "Not in a shop.");
      else completeNode(next, events);
      break;
    case "REST_ACTION": restAction(next, command.action, command.tileId, events); break;
    case "CHOOSE_TREASURE": chooseTreasure(next, command.relicId, events); break;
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
  // Presentation-only metadata is emitted to the UI but omitted from the
  // persisted log so M3 saves and deterministic gameplay hashes stay stable.
  const historyEvents = events.map(event => {
    if (event.type !== 'TILE_PLAYED') return event;
    const { element: _element, ...stableEvent } = event;
    return stableEvent;
  });
  next.log = [...next.log, ...historyEvents].slice(-CONFIG.logCap);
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

  const hpBeforePlacement = state.enemy.hp;
  const reactionEventStart = events.length;
  // Damage = sum of pips + chain length after placement (relic modifiers apply).
  const engraving = getEngraving(tile.engraving);
  let damage = tile.a.pips + tile.b.pips + state.chain.length + state.player.strength + (engraving?.tileDamage ?? 0);
  damage = Math.max(0, applyTileDamageBonus(state.relics, tile, damage) - (state.player.weakness ?? 0));
  state.player.weakness = 0;
  state.enemy.hp -= damage;
  events.push({
    type: "TILE_PLAYED",
    tileId,
    end,
    damage,
    chainLength: state.chain.length,
    element: engraving?.reactionElement ?? touchingPlacedHalf.element,
  });
  events.push({ type: "ENEMY_DAMAGED", amount: damage, source: "tile" });

  if (engraving?.goldOnPlay) gainGold(state, engraving.goldOnPlay, events);
  trigger(state, "tile_play", events);
  if (tile.engraving) trigger(state, "engraved_play", events);
  if (isFirstTile) trigger(state, "first_tile", events);
  trigger(state, "chain_length", events, state.chain.length);

  // Element reaction: the touching halves share a non-neutral element.
  // The first tile of a combat never triggers a reaction.
  if (
    !isFirstTile &&
    touchingChainHalf !== null &&
    (getEngraving(state.chain[end === "left" ? 1 : state.chain.length - 2]?.engraving)?.reactionElement ?? touchingChainHalf.element) !== "neutral" &&
    (getEngraving(state.chain[end === "left" ? 1 : state.chain.length - 2]?.engraving)?.reactionElement ?? touchingChainHalf.element) === (engraving?.reactionElement ?? touchingPlacedHalf.element)
  ) {
    const element = (engraving?.reactionElement ?? touchingPlacedHalf.element) as Exclude<Element, "neutral">;
    resolveReaction(state, element, events);
    if (engraving?.echoFraction) resolveReaction(state, element, events, engraving.echoFraction);
  }

  for (const event of events.slice(reactionEventStart)) if (event.type === 'REACTION') event.totalDamage = hpBeforePlacement - state.enemy.hp;
  checkBossPhase(state, events);
  resolveCombatEnd(state, events);
}

function resolveReaction(
  state: RunState,
  element: Exclude<Element, "neutral">,
  events: GameEvent[],
  fraction = 1,
): void {
  const before = {enemy:state.enemy.hp, player:state.player.hp, block:state.player.block, burn:state.enemy.burnStacks, hand:state.hand.length};
  const reaction: Extract<GameEvent,{type:'REACTION'}> = {type:'REACTION',element,echoed:fraction !== 1};
  events.push(reaction);
  trigger(state, "reaction", events);
  switch (element) {
    case "fire": {
      const damage = Math.floor(applyFireReactionBonus(state.relics, CONFIG.fireReactionDamage) * fraction);
      state.enemy.hp -= damage;
      events.push({ type: "ENEMY_DAMAGED", amount: damage, source: "fire reaction" });
      state.enemy.burnStacks += Math.floor(CONFIG.fireBurnStacks * fraction);
      events.push({ type: "BURN_APPLIED", stacks: state.enemy.burnStacks });
      break;
    }
    case "frost": {
      const block = Math.floor(applyFrostBlockBonus(state.relics, CONFIG.frostBlock) * fraction);
      state.player.block += block;
      events.push({ type: "BLOCK_GAINED", amount: block });
      break;
    }
    case "arcane": {
      drawTiles(state, Math.floor(fraction), events);
      break;
    }
    case "void": {
      state.enemy.hp -= Math.floor(CONFIG.voidReactionDamage * fraction);
      events.push({
        type: "ENEMY_DAMAGED",
        amount: Math.floor(CONFIG.voidReactionDamage * fraction),
        source: "void reaction",
      });
      state.player.hp -= Math.floor(CONFIG.voidSelfDamage * fraction);
      events.push({
        type: "PLAYER_DAMAGED",
        amount: Math.floor(CONFIG.voidSelfDamage * fraction),
        source: "void reaction",
      });
      break;
    }
  }
  reaction.damage=before.enemy-state.enemy.hp;
  reaction.burnApplied=state.enemy.burnStacks-before.burn;
  reaction.block=state.player.block-before.block;
  reaction.drawn=state.hand.length-before.hand;
  reaction.selfDamage=before.player-state.player.hp;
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
    checkBossPhase(state, events);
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
  const gift = ENEMY_DEFS.find(d => d.id === state.enemy.definitionId)?.playerStrengthOnAttack;
  if (gift) gainStrength(state, gift, events);
  const enemyDef=ENEMY_DEFS.find(d => d.id === state.enemy.definitionId);
  if (enemyDef?.debuffOnAttack) { state.player.weakness=(state.player.weakness??0)+enemyDef.debuffOnAttack; events.push({type:'PLAYER_WEAKENED',amount:enemyDef.debuffOnAttack}); }
  if (enemyDef?.healOnAttack) { const before=state.enemy.hp; state.enemy.hp=Math.min(state.enemy.maxHp,state.enemy.hp+enemyDef.healOnAttack); events.push({type:'ENEMY_HEALED',amount:state.enemy.hp-before}); }

  state.enemy.intentIndex = (state.enemy.intentIndex ?? 0) + 1;
  updateIntent(state.enemy, state.floor, state.difficulty);
  // 3. New turn: counter +1, draw back up to hand size.
  state.turn += 1;
  events.push({ type: "TURN_ENDED", turn: state.turn });
  const toDraw = CONFIG.handSize - state.hand.length;
  if (toDraw > 0) {
    drawTiles(state, toDraw, events);
  }
  state.discardedThisTurn = false;
  trigger(state, "turn_start", events);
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

  if (choice.kind === "engrave") {
    if (!state.collection.some(t=>!t.engraving)) { reject(events,"CHOOSE_REWARD","All tiles are engraved."); return; }
    const choices = shuffle(state.rngState, ENGRAVINGS.map(e=>e.id));
    state.rngState=choices.state; state.engravingChoices=choices.items.slice(0,CONFIG.engravingOfferCount);
    state.phase="engrave"; events.push({type:"REWARD_CHOSEN",rewardId,kind:choice.kind}); return;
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
      gainRelic(state, choice.relicId, events);
    }
  }

  events.push({ type: "REWARD_CHOSEN", rewardId, kind: choice.kind });
  finishReward(state, events);
}

function finishReward(state: RunState, events: GameEvent[]) {
  if (state.enemy.kind === "elite" || state.enemy.kind === "boss") {
    state.relicChoices = pickRelics(state, 2);
    if (state.relicChoices.length) { state.phase = "relic_choice"; return; }
  }
  completeNode(state, events);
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
    state.enemiesKilled += 1;
    trigger(state, "enemy_kill", events);
    const kind = state.enemy.kind ?? "battle";
    gainGold(state, kind === "boss" ? CONFIG.bossGold : kind === "elite" ? CONFIG.eliteGold : CONFIG.battleGold + CONFIG.battleGoldScaling * state.combatIndex, events);
    state.combatIndex += 1;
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

  choices.push({id:"reward-engrave",kind:"engrave",label:"Engrave a tile",description:"Add an engraving to an unengraved tile."});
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

// Relic actions use a small trigger/action vocabulary. Secondary gold/strength
// bonuses fire once per gain, not recursively on their own bonus.
function trigger(s: RunState, on: RelicTrigger, events: GameEvent[], threshold?: number) {
  for (const effect of getTriggers(s.relics, on, threshold)) {
    switch (effect.action) {
      case 'block': s.player.block += effect.amount; events.push({type:'BLOCK_GAINED',amount:effect.amount}); break;
      case 'heal': s.player.hp = Math.min(s.player.maxHp, s.player.hp + effect.amount); break;
      case 'gold': gainGold(s,effect.amount,events,on !== 'gold_gain'); break;
      case 'strength': gainStrength(s,effect.amount,events,on !== 'strength_gain'); break;
    }
  }
}
function gainGold(s: RunState, amount: number, events: GameEvent[], apply = true) {
  s.gold += amount; s.goldEarned += amount; events.push({type:'GOLD_GAINED',amount});
  if (apply) trigger(s,'gold_gain',events,s.gold);
}
function gainStrength(s: RunState, amount: number, events: GameEvent[], apply = true) {
  s.player.strength += amount; events.push({type:'STRENGTH_GAINED',amount});
  if (apply) trigger(s,'strength_gain',events);
}
function gainRelic(s: RunState, id: string, events: GameEvent[]) {
  if (!s.relics.includes(id)) { s.relics.push(id); events.push({type:'RELIC_GAINED',relicId:id}); trigger(s,'relic_gain',events); }
}
function pickRelics(s: RunState, count: number): string[] {
  const unowned = RELIC_DEFS.filter(r=>!s.relics.includes(r.id)).map(r=>r.id);
  const pick = shuffle(s.rngState, unowned); s.rngState = pick.state;
  return pick.items.slice(0,count);
}
function checkBossPhase(s: RunState, events: GameEvent[]) {
  if (s.enemy.kind === 'boss' && (s.enemy.phaseIndex ?? 0) === 0 && s.enemy.hp <= s.enemy.maxHp * CONFIG.phaseThreshold) {
    s.enemy.phaseIndex = 1; s.enemy.intentIndex = 0; updateIntent(s.enemy,s.floor,s.difficulty);
    events.push({type:'PHASE_CHANGE',phase:2,intent:s.enemy.attack});
  }
}
function chooseMapNode(s: RunState, nodeId: string, events: GameEvent[]) {
  const node = legalMapNodes(s).find(n=>n.id===nodeId);
  if (!node) { reject(events,'CHOOSE_MAP_NODE','That node is not reachable.'); return; }
  s.currentNodeId=node.id;
  events.push({type:'MAP_NODE_CHOSEN',nodeId,nodeType:node.type});
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    const defs = ENEMY_DEFS.filter(d=>d.kind===node.type && d.floors.includes(s.floor));
    const pick = nextInt(s.rngState,0,defs.length-1); s.rngState=pick.state;
    s.enemy=makeEnemy(defs[pick.value],s.floor,s.difficulty);
    s.player.block=0; s.player.weakness=0; s.turn=1; s.chain=[]; s.discard=[]; s.hand=[]; s.discardedThisTurn=false;
    const shuffled=shuffle(s.rngState,s.collection); s.rngState=shuffled.state; s.deck=shuffled.items;
    s.phase='combat'; drawTiles(s,CONFIG.handSize,events);
    trigger(s,'combat_start',events); trigger(s,'turn_start',events);
    events.push({type:'COMBAT_STARTED',enemyName:s.enemy.name,enemyHp:s.enemy.hp,enemyAttack:s.enemy.attack,combatIndex:s.combatIndex});
  } else if (node.type === 'shop') {
    s.phase='shop'; const relic = pickRelics(s,1)[0];
    s.shopOffers = (['tile','relic','remove','heal'] as const).map(kind=>({id:`shop-${kind}`,kind,price:CONFIG.shopPrices[kind],purchased:false,...(kind === 'relic' && relic ? {relicId:relic} : {})}));
  } else if (node.type === 'rest') { s.phase='rest'; }
  else { s.relicChoices=pickRelics(s,2); if (s.relicChoices.length) s.phase='treasure'; else completeNode(s,events); }
}
function removeTile(s: RunState, tileId?: string): boolean {
  if (s.collection.length <= CONFIG.minDeckSize || !tileId) return false;
  const index=s.collection.findIndex(t=>t.id===tileId); if (index<0) return false;
  s.collection.splice(index,1); return true;
}
function buyShopItem(s: RunState, offerId: string, tileId: string | undefined, events: GameEvent[]) {
  const offer=s.shopOffers.find(o=>o.id===offerId);
  if (s.phase!=='shop' || !offer || offer.purchased || s.gold < offer.price || (offer.kind==='relic' && (!offer.relicId || s.relics.includes(offer.relicId)))) { reject(events,'BUY_SHOP_ITEM','Offer unavailable or insufficient gold.'); return; }
  if (offer.kind==='remove' && !removeTile(s,tileId)) { reject(events,'BUY_SHOP_ITEM','Choose an owned tile; at least five must remain.'); return; }
  s.gold-=offer.price; offer.purchased=true;
  if (offer.kind==='tile') { const g=generateTile(s.rngState,`tile-${s.nextTileId++}`); s.rngState=g.state; s.collection.push(g.tile); }
  if (offer.kind==='relic' && offer.relicId) gainRelic(s,offer.relicId,events);
  if (offer.kind==='heal') s.player.hp=Math.min(s.player.maxHp,s.player.hp+CONFIG.shopHeal);
  events.push({type:'SHOP_PURCHASE',offerId,price:offer.price});
}
function restAction(s: RunState, action: 'heal' | 'remove_tile', tileId: string | undefined, events: GameEvent[]) {
  if (s.phase!=='rest' || (action !== 'heal' && action !== 'remove_tile')) {reject(events,'REST_ACTION','Invalid rest action.');return;}
  if (action==='remove_tile' && !removeTile(s,tileId)) {reject(events,'REST_ACTION','Choose an owned tile; at least five must remain.');return;}
  if (action==='heal') s.player.hp=Math.min(s.player.maxHp,s.player.hp+Math.floor(s.player.maxHp*CONFIG.restHealFraction));
  completeNode(s,events);
}
function chooseTreasure(s: RunState, relicId: string, events: GameEvent[]) {
  if ((s.phase!=='treasure' && s.phase!=='relic_choice') || !s.relicChoices.includes(relicId) || s.relics.includes(relicId)) { reject(events,'CHOOSE_TREASURE','Relic not offered.'); return; }
  gainRelic(s,relicId,events); s.relicChoices=[]; completeNode(s,events);
}
function completeNode(s: RunState, events: GameEvent[]) {
  const node=s.map.find(n=>n.id===s.currentNodeId);
  events.push({type:'NODE_COMPLETED',nodeType:node?.type ?? 'battle'});
  if (node?.type==='boss') {
    s.player.hp=Math.min(s.player.maxHp,s.player.hp+Math.floor(s.player.maxHp*CONFIG.bossHealFraction)); s.floorsCleared++;
    if (s.floor===CONFIG.floors) {s.phase='victory';events.push({type:'RUN_WON'});return;}
    s.floor++; const map=generateMap(s.rngState,s.floor);s.rngState=map.rngState;s.map=map.map;s.currentNodeId=null;
  }
  s.phase='map';
}

function engraveTile(s: RunState, tileId: string, engravingId: string, events: GameEvent[]) {
  const tile = s.collection.find(t=>t.id===tileId);
  if (s.phase !== 'engrave' || !tile || tile.engraving || !s.engravingChoices.some(id=>id===engravingId)) { reject(events,'ENGRAVE_TILE','Choose an unengraved tile and an offered engraving.'); return; }
  const id = s.engravingChoices.find(e=>e===engravingId)!;
  for (const pile of [s.collection,s.deck,s.hand,s.discard]) for (const t of pile) if (t.id===tileId) t.engraving=id;
  s.engravingChoices=[]; events.push({type:'TILE_ENGRAVED',tileId,engravingId:id}); finishReward(s,events);
}
