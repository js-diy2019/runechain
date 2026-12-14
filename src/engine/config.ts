import type { Element } from "./types";

/** All balance numbers for Milestone 1 live here. */
export const CONFIG = {
  playerMaxHp: 50,
  handSize: 5,
  startingDeckSize: 12,

  firstEnemyHp: 35,
  firstEnemyAttack: 6,
  enemyHpScaling: 10, // +HP per combat won
  enemyAttackScaling: 1, // +attack per combat won

  elementWeights: {
    neutral: 0.3,
    fire: 0.2,
    frost: 0.2,
    arcane: 0.15,
    void: 0.15,
  } as Record<Element, number>,

  minPips: 0,
  maxPips: 6,
  fireReactionDamage: 3,
  fireBurnStacks: 1,
  burnDecay: 1,
  cinderCrownDamage: 3,
  frostHeartBlock: 2,
  heavyPipsThreshold: 6,
  heavyPipsDamage: 2,
  burnDamagePerStack: 2,
  frostBlock: 3,
  voidReactionDamage: 5,
  voidSelfDamage: 1,

  healRewardAmount: 10,

  maxDifficulty: 10,
  difficultyHpPerLevel: 0.05,
  difficultyAttackPerLevel: 0.025,
  engravingDamage: 3,
  engravingGold: 10,
  echoFraction: 0.5,
  engravingOfferCount: 2,
  engravingWard: 2, engravingHeal: 1,
  floors: 3,
  mapColumns: 5,
  mapRows: 3,
  nodeWeights: { battle: 5, shop: 2, rest: 2, treasure: 2, elite: 2, event: 2 },
  eventValues: {smallGold:20,largeGold:45,smallHeal:10,largeHeal:20,smallCost:20,largeCost:35,hpCost:8},
  // Rarity weights are selected first, then a relic uniformly within that rarity.
  // Boss rewards use their own table; shops and ordinary rewards cannot roll boss relics.
  relicRarityWeights: {
    reward: [
      {common:70,uncommon:25,rare:5,boss:0},
      {common:50,uncommon:35,rare:15,boss:0},
      {common:35,uncommon:40,rare:25,boss:0},
    ],
    shop: [
      {common:60,uncommon:30,rare:10,boss:0},
      {common:45,uncommon:35,rare:20,boss:0},
      {common:30,uncommon:40,rare:30,boss:0},
    ],
    boss: [
      {common:0,uncommon:20,rare:40,boss:40},
      {common:0,uncommon:15,rare:40,boss:45},
      {common:0,uncommon:10,rare:40,boss:50},
    ],
  },
  // Blight tile stats: neutral pip pair, self-damage and chain-bonus penalty.
  curseStats: {
    'ash-clog': {pips:[0,0],selfDamage:0,chainPenalty:0},
    'dull-clog': {pips:[1,1],selfDamage:0,chainPenalty:0},
    'sealed-clog': {pips:[2,2],selfDamage:0,chainPenalty:0},
    'blood-pact': {pips:[1,2],selfDamage:2,chainPenalty:0},
    'blood-price': {pips:[3,3],selfDamage:4,chainPenalty:0},
    'broken-link': {pips:[2,4],selfDamage:0,chainPenalty:2},
    'rusted-link': {pips:[3,4],selfDamage:0,chainPenalty:3},
    'bitter-link': {pips:[4,5],selfDamage:2,chainPenalty:2},
  },
  minDeckSize: 5,
  battleGold: 25,
  battleGoldScaling: 5,
  eliteGold: 60,
  bossGold: 120,
  shopPrices: { tile: 30, relic: 100, remove: 75, heal: 40 },
  shopHeal: 25,
  restHealFraction: 0.3,
  bossHealFraction: 0.2,
  floorHpMultiplier: [1, 1.25, 1.5],
  floorAttackMultiplier: [1, 1.1, 1.2],
  // Indexed to definitions in enemies.ts. Phase patterns are attack multipliers.
  regularStats: [[35,6],[32,7],[38,5],[36,6],[34,7],[40,5],[37,6],[33,7],[34,6],[36,5],[39,6],[32,8],[30,8],[42,5],[35,7],[38,6],[33,8],[41,5],[36,7],[34,6],[43,5],[31,8],[37,6],[40,6]],
  regularPatterns: [[1,1.2],[1,0.8],[0.8,1.3,1],[1.2,0.9],[0.8,1.2],[1.1,0.9],[1,1.15,0.9],[0.9,1.2],[1.2,0.8],[0.85,1.15],[1,1.25,0.8],[1.1,1],[0.9,1.3],[1.15,0.85],[1,0.9,1.2],[0.8,1.1]],
  eliteStats: [[55,8],[60,7],[52,9],[58,8],[62,7],[54,9],[64,7],[57,8]],
  bossStats: [[75,8],[90,9],[105,10],[100,11],[78,9],[96,10]],
  bossPatterns: [[[1,1.2],[1.4,0.8]], [[1.1,0.9,1.2],[1.4,1]], [[1,1.3],[1.2,1.5,0.8]], [[1.2,0.8],[1.5,0.9]], [[0.9,1.2],[1.3,1]], [[1.1,1,0.9],[1.5,0.8]]],
  // Weights for one, two, or three enemies; bosses stay solo until tuned.
  encounterSizeWeights: [[80,20,0],[65,30,5],[50,35,15]],
  encounterHpScale: [1,0.65,0.5],
  encounterAttackScale: [1,0.8,0.65],
  phaseThreshold: 0.5,
  enemyDebuff: 2, enemySelfHeal: 4,
  newRelic: { firstBlock:3, engravedGold:3, richThreshold:100, richBlock:2, longChain:5, longBlock:1, killStrength:1, turnGold:1 },
  enemyGiftStrength: 1,
  extraRelic: {small:1, medium:2, large:3, heal:2, gold:3, threshold:3},
  relicValues: { turnBlock: 2, killHeal: 3, tileBlock: 1, chainThreshold: 4, chainStrength: 1, goldBonus: 5, strengthBonus: 1, startStrength: 1, reactionGold: 2, healOnGain: 4 },
  logCap: 100,
};
