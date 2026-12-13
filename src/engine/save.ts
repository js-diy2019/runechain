import type { RunState } from './types';

// Storage belongs to the UI; the engine only serializes plain data.
export const SAVE_KEY = 'runechain.save.v1';
export const SAVE_VERSION = 1;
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
function tile(value: unknown): boolean { return object(value) && typeof value.id === 'string' && half(value.a) && half(value.b); }
function placed(value: unknown): boolean { return object(value) && typeof value.tileId === 'string' && half(value.left) && half(value.right); }
function choice(value: unknown): boolean {
  return object(value) && typeof value.id === 'string' && typeof value.label === 'string' &&
    typeof value.description === 'string' && typeof value.kind === 'string' && ['tile','heal','relic'].includes(value.kind) &&
    (value.relicId === undefined || typeof value.relicId === 'string');
}
/** Returns null for corrupt, incomplete, or unsupported saves. */
export function deserializeState(json: string): RunState | null {
  let s: unknown;
  try { s = JSON.parse(json); } catch { return null; }
  if (!object(s) || s.version !== SAVE_VERSION || typeof s.seed !== 'string' ||
    !integer(s.rngState) || s.rngState < 0 || s.rngState > 0xffffffff ||
    !integer(s.nextTileId) || !integer(s.combatIndex) || !integer(s.turn) ||
    typeof s.phase !== 'string' || !['combat','reward','defeat'].includes(s.phase) ||
    typeof s.discardedThisTurn !== 'boolean' ||
    !object(s.player) || !number(s.player.hp) || !number(s.player.maxHp) || !number(s.player.block) ||
    !object(s.enemy) || typeof s.enemy.name !== 'string' || !number(s.enemy.hp) || !number(s.enemy.maxHp) || !number(s.enemy.attack) || !number(s.enemy.burnStacks) ||
    !Array.isArray(s.collection) || !s.collection.every(tile) ||
    !Array.isArray(s.deck) || !s.deck.every(tile) || !Array.isArray(s.hand) || !s.hand.every(tile) ||
    !Array.isArray(s.discard) || !s.discard.every(tile) || !Array.isArray(s.chain) || !s.chain.every(placed) ||
    !Array.isArray(s.relics) || !s.relics.every(id => typeof id === 'string') ||
    !Array.isArray(s.rewardChoices) || !s.rewardChoices.every(choice) ||
    !Array.isArray(s.log) || !s.log.every(event => object(event) && typeof event.type === 'string')) return null;
  return s as unknown as RunState;
}
