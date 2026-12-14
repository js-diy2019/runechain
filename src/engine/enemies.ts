import { CONFIG } from './config';
import type { CurseId } from './curses';
import type { EnemyState } from './types';
export type CombatKind = 'battle' | 'elite' | 'boss';
export interface EnemyDef { id: string; name: string; kind: CombatKind; floors: number[]; statsIndex: number; phases?: number[][]; playerStrengthOnAttack?: number; debuffOnAttack?: number; healOnAttack?: number; onDefeat?: Array<{action:'gain_curse';curseId:CurseId}>; }
export const ENEMY_DEFS: EnemyDef[] = [
  ...['Ember Imp','Frost Whelp','Gloom Adept','Cinder Brute','Rime Stalker','Void Revenant','Ash Cultist','Hex Warden'].map((name,i) => ({ id:`regular-${i}`, name, kind:'battle' as const, floors:i<2?[1]:i<5?[1,2]:[2,3], statsIndex:i })),
  ...['Mist Hexer','Moss Mender','Glass Duelist','Stone Caller'].map((name,i) => ({id:`regular-${i+8}`,name,kind:'battle' as const,floors:[2,3],statsIndex:i+8,phases:[CONFIG.regularPatterns[i]], ...(i===0?{debuffOnAttack:CONFIG.enemyDebuff,onDefeat:[{action:'gain_curse' as const,curseId:'ash-clog' as const}]}:{}), ...(i===1?{healOnAttack:CONFIG.enemySelfHeal}:{})})),
  ...['Cinder Archer','Rime Scribe','Vault Scavenger','Night Harrier','Ashbinder','Copper Golem','Hollow Seeker','Mire Oracle','Charred Knight','Frost Weaver','Mist Warden','Veil Lurker'].map((name,i)=>({id:`regular-${i+12}`,name,kind:'battle' as const,floors:i<4?[1,2]:i<8?[2,3]:[3],statsIndex:i+12,phases:[CONFIG.regularPatterns[i+4]],...(i===1||i===8?{debuffOnAttack:CONFIG.enemyDebuff}:{}),...(i===5||i===10?{healOnAttack:CONFIG.enemySelfHeal}:{})})),
  ...['Iron Sentinel','Ash Champion','Void Hunter','Rune Giant','Sable Knight','Cinder Regent','Mist Colossus','Obsidian Warden'].map((name,i) => ({id:`elite-${i}`,name,kind:'elite' as const,floors:[2,3],statsIndex:i, ...(i === 2 ? {playerStrengthOnAttack: CONFIG.enemyGiftStrength} : {}), ...(i===1?{onDefeat:[{action:'gain_curse' as const,curseId:'blood-pact' as const}]}:{})})),
  ...['The Furnace','Winter Regent','The Hollow King','The Mirror King','The Ember Oracle','The Nameless Crown'].map((name,i) => ({id:`boss-${i+1}`,name,kind:'boss' as const,floors:[i===4?1:i===5?2:Math.min(i+1,3)],statsIndex:i,phases:CONFIG.bossPatterns[i]})),
];
export const ENEMY_NAMES = ENEMY_DEFS.filter(d=>d.kind==='battle').map(d=>d.name);
export function createEnemy(combatIndex: number) {
  const hp = CONFIG.firstEnemyHp + combatIndex * CONFIG.enemyHpScaling;
  return { name: ENEMY_NAMES[combatIndex % ENEMY_NAMES.length], hp, maxHp:hp, attack:CONFIG.firstEnemyAttack + combatIndex * CONFIG.enemyAttackScaling };
}
export function makeEnemy(def: EnemyDef, floor: number, difficulty = 0): EnemyState {
  const stats = def.kind === 'battle' ? CONFIG.regularStats : def.kind === 'elite' ? CONFIG.eliteStats : CONFIG.bossStats;
  const [baseHp, baseAttack] = stats[def.statsIndex];
  const hp = Math.round(baseHp * CONFIG.floorHpMultiplier[floor-1] * (1 + CONFIG.difficultyHpPerLevel * difficulty));
  const base = Math.round(baseAttack * CONFIG.floorAttackMultiplier[floor-1] * (1 + CONFIG.difficultyAttackPerLevel * difficulty));
  return { name:def.name, hp, maxHp:hp, attack:Math.round(base * (def.phases?.[0][0] ?? 1)), burnStacks:0, definitionId:def.id, kind:def.kind, phaseIndex:0, intentIndex:0, ...(def.playerStrengthOnAttack ? {playerStrengthOnAttack:def.playerStrengthOnAttack} : {}), ...(def.debuffOnAttack ? {debuffOnAttack:def.debuffOnAttack} : {}), ...(def.healOnAttack ? {healOnAttack:def.healOnAttack} : {}) };
}
export function updateIntent(enemy: EnemyState, floor: number, difficulty = 0): void {
  const def = ENEMY_DEFS.find(d=>d.id===enemy.definitionId);
  if (!def?.phases) return;
  const stats = def.kind==='boss' ? CONFIG.bossStats : def.kind==='elite' ? CONFIG.eliteStats : CONFIG.regularStats;
  const base = Math.round(stats[def.statsIndex][1] * CONFIG.floorAttackMultiplier[floor-1] * (1 + CONFIG.difficultyAttackPerLevel * difficulty));
  const pattern = def.phases[enemy.phaseIndex ?? 0];
  enemy.attack = Math.round(base * pattern[(enemy.intentIndex ?? 0) % pattern.length]);
}
