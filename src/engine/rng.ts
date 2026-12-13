/**
 * Seeded PRNG (mulberry32). The entire PRNG state is a single uint32 that is
 * stored in RunState, so runs are fully deterministic and serializable.
 * No Math.random anywhere in the engine.
 */

/** FNV-1a 32-bit hash of a seed string. */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function createRngState(seed: string): number {
  return hashSeed(seed);
}

export function nextFloat(state: number): { value: number; state: number } {
  const t = (state + 0x6d2b79f5) >>> 0;
  let r = Math.imul(t ^ (t >>> 15), t | 1);
  r ^= r + Math.imul(r ^ (r >>> 7), t | 61);
  const value = ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  return { value, state: t };
}

export function nextInt(
  state: number,
  minInclusive: number,
  maxInclusive: number,
): { value: number; state: number } {
  const roll = nextFloat(state);
  const range = maxInclusive - minInclusive + 1;
  return {
    value: minInclusive + Math.floor(roll.value * range),
    state: roll.state,
  };
}

export function pickWeighted<T>(
  state: number,
  entries: Array<{ item: T; weight: number }>,
): { value: T; state: number } {
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  const roll = nextFloat(state);
  let remaining = roll.value * total;
  for (const entry of entries) {
    remaining -= entry.weight;
    if (remaining < 0) {
      return { value: entry.item, state: roll.state };
    }
  }
  return { value: entries[entries.length - 1].item, state: roll.state };
}

/** Fisher–Yates shuffle driven by the seeded PRNG. Does not mutate the input. */
export function shuffle<T>(state: number, items: T[]): { items: T[]; state: number } {
  const arr = [...items];
  let s = state;
  for (let i = arr.length - 1; i > 0; i--) {
    const roll = nextInt(s, 0, i);
    s = roll.state;
    const j = roll.value;
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return { items: arr, state: s };
}
