import { CONFIG } from './config';
import type { EnemyState } from './types';
export type CombatKind = 'battle' | 'elite' | 'boss';
export interface EnemyDef { id: string; name: string; kind: CombatKind; floors: number[]; statsIndex: number; phases?: number[][]; playerStrengthOnAttack?: number; }
export const ENEMY_DEFS: EnemyDef[] = [
  ...['Ember Imp','Frost Whelp','Gloom Adept','Cinder Brute','Rime Stalker','Void Revenant','Ash Cultist','Hex Warden'].map((name,i) => ({ id:`regular-${i}`, name, kind:'battle' as const, floors:i<2?[1]:i<5?[1,2]:[2,3], statsIndex:i })),
  ...['Iron Sentinel','Ash Champion','Void Hunter'].map((name,i) => ({id:`elite-${i}`,name,kind:'elite' as const,floors:[2,3],statsIndex:i, ...(i === 2 ? {playerStrengthOnAttack: CONFIG.enemyGiftStrength} : {})})),
  ...['The Furnace','Winter Regent','The Hollow King'].map((name,i) => ({id:`boss-${i+1}`,name,kind:'boss' as const,floors:[i+1],statsIndex:i,phases:CONFIG.bossPatterns[i]})),
];
export const ENEMY_NAMES = ENEMY_DEFS.filter(d=>d.kind==='battle').map(d=>d.name);
export function createEnemy(combatIndex: number) {
  const hp = CONFIG.firstEnemyHp + combatIndex * CONFIG.enemyHpScaling;
  return { name: ENEMY_NAMES[combatIndex % ENEMY_NAMES.length], hp, maxHp:hp, attack:CONFIG.firstEnemyAttack + combatIndex * CONFIG.enemyAttackScaling };
}
export function makeEnemy(def: EnemyDef, floor: number): EnemyState {
  const stats = def.kind === 'battle' ? CONFIG.regularStats : def.kind === 'elite' ? CONFIG.eliteStats : CONFIG.bossStats;
  const [baseHp, baseAttack] = stats[def.statsIndex];
  const hp = Math.round(baseHp * CONFIG.floorHpMultiplier[floor-1]);
  const base = Math.round(baseAttack * CONFIG.floorAttackMultiplier[floor-1]);
  return { name:def.name, hp, maxHp:hp, attack:Math.round(base * (def.phases?.[0][0] ?? 1)), burnStacks:0, definitionId:def.id, kind:def.kind, phaseIndex:0, intentIndex:0, ...(def.playerStrengthOnAttack ? {playerStrengthOnAttack:def.playerStrengthOnAttack} : {}) };
}
export function updateIntent(enemy: EnemyState, floor: number): void {
  const def = ENEMY_DEFS.find(d=>d.id===enemy.definitionId);
  if (!def?.phases) return;
  const base = Math.round(CONFIG.bossStats[def.statsIndex][1] * CONFIG.floorAttackMultiplier[floor-1]);
  const pattern = def.phases[enemy.phaseIndex ?? 0];
  enemy.attack = Math.round(base * pattern[(enemy.intentIndex ?? 0) % pattern.length]);
}
