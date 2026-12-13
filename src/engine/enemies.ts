import { CONFIG } from "./config";

export const ENEMY_NAMES = [
  "Ember Imp",
  "Frost Whelp",
  "Gloom Adept",
  "Cinder Brute",
  "Rime Stalker",
  "Void Revenant",
  "Ash Cultist",
  "Hex Warden",
];

export interface EnemySpec {
  name: string;
  hp: number;
  maxHp: number;
  attack: number;
}

/**
 * Enemy stats scale with the number of combats already won:
 * HP = 35 + 10 * combatIndex, attack = 6 + 1 * combatIndex.
 * Names cycle deterministically by combat index (no RNG consumed).
 */
export function createEnemy(combatIndex: number): EnemySpec {
  const hp = CONFIG.firstEnemyHp + combatIndex * CONFIG.enemyHpScaling;
  const attack = CONFIG.firstEnemyAttack + combatIndex * CONFIG.enemyAttackScaling;
  return {
    name: ENEMY_NAMES[combatIndex % ENEMY_NAMES.length],
    hp,
    maxHp: hp,
    attack,
  };
}
