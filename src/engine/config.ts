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
  difficultyHpPerLevel: 0.10,
  difficultyAttackPerLevel: 0.05,
  engravingDamage: 3,
  engravingGold: 10,
  echoFraction: 0.5,
  engravingOfferCount: 2,
  floors: 3,
  mapColumns: 5,
  mapRows: 3,
  nodeWeights: { battle: 5, shop: 2, rest: 2, treasure: 2, elite: 2 },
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
  regularStats: [[35,6],[32,7],[38,5],[36,6],[34,7],[40,5],[37,6],[33,7],[34,6],[36,5],[39,6],[32,8]],
  regularPatterns: [[1,1.2],[1,0.8],[0.8,1.3,1],[1.2,0.9]],
  eliteStats: [[55,8],[60,7],[52,9],[58,8],[62,7]],
  bossStats: [[75,8],[90,9],[105,10],[100,11]],
  bossPatterns: [[[1,1.2],[1.4,0.8]], [[1.1,0.9,1.2],[1.4,1]], [[1,1.3],[1.2,1.5,0.8]], [[1.2,0.8],[1.5,0.9]]],
  phaseThreshold: 0.5,
  enemyDebuff: 2, enemySelfHeal: 4,
  newRelic: { firstBlock:3, engravedGold:3, richThreshold:100, richBlock:2, longChain:5, longBlock:1, killStrength:1, turnGold:1 },
  enemyGiftStrength: 1,
  relicValues: { turnBlock: 2, killHeal: 3, tileBlock: 1, chainThreshold: 4, chainStrength: 1, goldBonus: 5, strengthBonus: 1, startStrength: 1, reactionGold: 2, healOnGain: 4 },
  logCap: 100,
};
