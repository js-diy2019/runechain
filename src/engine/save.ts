import type { RunState } from './types';
import { generateMap } from './map';
import { getEngraving } from './engravings';

// Storage belongs to the UI; the engine only serializes plain data.
export const SAVE_KEY = 'runechain.save.v3';
export const V2_SAVE_KEY = 'runechain.save.v2';
export const LEGACY_SAVE_KEY = 'runechain.save.v1';
export const SAVE_VERSION = 3;
export function serializeState(state: RunState): string { return JSON.stringify(state); }

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function number(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value); }
function integer(value: unknown): value is number { return number(value) && Number.isInteger(value); }
function half(value: unknown): boolean {
  return object(value) && integer(value.pips) && value.pips >= 0 && value.pips <= 6 &&
    typeof value.element === 'string' && ['neutral','fire','frost','arcane','void'].includes(value.element);
}
function tile(value: unknown): boolean { return object(value) && typeof value.id === 'string' && half(value.a) && half(value.b) && (value.engraving === undefined || (typeof value.engraving === 'string' && !!getEngraving(value.engraving))); }
function placed(value: unknown): boolean { return object(value) && typeof value.tileId === 'string' && half(value.left) && half(value.right) && (value.engraving === undefined || (typeof value.engraving === 'string' && !!getEngraving(value.engraving))); }
function choice(value: unknown): boolean {
  return object(value) && typeof value.id === 'string' && typeof value.label === 'string' &&
    typeof value.description === 'string' && typeof value.kind === 'string' && ['tile','heal','relic','engrave'].includes(value.kind) &&
    (value.relicId === undefined || typeof value.relicId === 'string');
}
/** Returns null for corrupt, incomplete, or unsupported saves. */
export function deserializeState(json: string): RunState | null {
  let s: unknown;
  try { s = JSON.parse(json); } catch { return null; }
  if (!object(s) || s.version !== SAVE_VERSION || typeof s.seed !== 'string' ||
    !integer(s.rngState) || s.rngState < 0 || s.rngState > 0xffffffff ||
    !integer(s.nextTileId) || !integer(s.combatIndex) || !integer(s.turn) ||
    typeof s.phase !== 'string' || !['engrave','map','combat','reward','relic_choice','shop','rest','treasure','victory','defeat'].includes(s.phase) ||
    typeof s.discardedThisTurn !== 'boolean' ||
    !object(s.player) || !number(s.player.hp) || !number(s.player.maxHp) || !number(s.player.block) ||
    !object(s.enemy) || typeof s.enemy.name !== 'string' || !number(s.enemy.hp) || !number(s.enemy.maxHp) || !number(s.enemy.attack) || !number(s.enemy.burnStacks) ||
    !Array.isArray(s.collection) || !s.collection.every(tile) ||
    !Array.isArray(s.deck) || !s.deck.every(tile) || !Array.isArray(s.hand) || !s.hand.every(tile) ||
    !Array.isArray(s.discard) || !s.discard.every(tile) || !Array.isArray(s.chain) || !s.chain.every(placed) ||
    !Array.isArray(s.relics) || !s.relics.every(id => typeof id === 'string') ||
    !Array.isArray(s.rewardChoices) || !s.rewardChoices.every(choice) ||
    !Array.isArray(s.log) || !s.log.every(event => object(event) && typeof event.type === 'string')) return null;
  if (!integer(s.difficulty) || s.difficulty < 0 || s.difficulty > 10 || !Array.isArray(s.engravingChoices) || !s.engravingChoices.every(x => ['sharpened','kindled','gilded','echo','wild'].includes(x)) || !integer(s.floor) || s.floor < 1 || s.floor > 3 || !integer(s.floorsCleared) || !integer(s.gold) || s.gold < 0 || !integer(s.goldEarned) || !integer(s.enemiesKilled) || !number((s.player as Record<string, unknown>).strength) ||
      !Array.isArray(s.map) || !s.map.every(n => object(n) && typeof n.id === 'string' && integer(n.floor) && integer(n.row) && integer(n.column) && typeof n.type === 'string' && Array.isArray(n.next) && n.next.every((id: unknown) => typeof id === 'string')) ||
      !(s.currentNodeId === null || typeof s.currentNodeId === 'string') || !Array.isArray(s.relicChoices) || !s.relicChoices.every(id => typeof id === 'string') ||
      !Array.isArray(s.shopOffers) || !s.shopOffers.every(o => object(o) && typeof o.id === 'string' && typeof o.kind === 'string' && number(o.price) && typeof o.purchased === 'boolean')) return null;
  return s as unknown as RunState;
}

/** Migrate an authentic v1 save, preserving combat and seeded RNG progression. */
export function migrateV1(json: string): RunState {
  const old: unknown = JSON.parse(json);
  if (!object(old) || old.version !== 1 || !integer(old.rngState) || typeof old.seed !== 'string' || !object(old.player) || !Array.isArray(old.collection)) throw new Error('Invalid v1 save');
  const generated = generateMap(old.rngState, 1);
  generated.map[0].type = 'battle';
  const candidate = { ...old, version: 3, difficulty: 0, engravingChoices: [], rngState: generated.rngState,
    player: { ...old.player, strength: 0 }, floor: 1, floorsCleared: 0, gold: 0, goldEarned: 0,
    enemiesKilled: integer(old.combatIndex) ? old.combatIndex : 0, map: generated.map,
    currentNodeId: generated.map[0].id, relicChoices: [], shopOffers: [] };
  const state = deserializeState(JSON.stringify(candidate));
  if (!state) throw new Error('Invalid v1 save');
  return state;
}

export function migrateV2(json: string): RunState {
  const old: unknown = JSON.parse(json);
  if (!object(old) || old.version !== 2) throw new Error('Invalid v2 save');
  const candidate = { ...old, version: 3, difficulty: 0, engravingChoices: [] };
  const state = deserializeState(JSON.stringify(candidate));
  if (!state) throw new Error('Invalid v2 save');
  return state;
}
