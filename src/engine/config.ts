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

  logCap: 100,
};
