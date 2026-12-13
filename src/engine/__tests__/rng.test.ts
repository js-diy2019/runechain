import { describe, expect, it } from "vitest";
import { createRngState, nextFloat, nextInt, shuffle } from "../rng";

describe("rng", () => {
  it("produces the same sequence for the same seed", () => {
    let s1 = createRngState("seed");
    let s2 = createRngState("seed");
    for (let i = 0; i < 20; i++) {
      const a = nextFloat(s1);
      const b = nextFloat(s2);
      expect(a.value).toBe(b.value);
      s1 = a.state;
      s2 = b.state;
    }
  });

  it("continues identically after a JSON round-trip of the state", () => {
    let s = createRngState("seed");
    for (let i = 0; i < 5; i++) {
      s = nextFloat(s).state;
    }
    const restored = JSON.parse(JSON.stringify(s)) as number;
    const a = nextFloat(s);
    const b = nextFloat(restored);
    expect(a.value).toBe(b.value);
    expect(a.state).toBe(b.state);
  });

  it("nextInt stays within range", () => {
    let s = createRngState("x");
    for (let i = 0; i < 200; i++) {
      const roll = nextInt(s, 2, 5);
      expect(roll.value).toBeGreaterThanOrEqual(2);
      expect(roll.value).toBeLessThanOrEqual(5);
      s = roll.state;
    }
  });

  it("shuffle is a deterministic permutation", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const a = shuffle(createRngState("s"), input);
    const b = shuffle(createRngState("s"), input);
    expect(a.items).toEqual(b.items);
    expect([...a.items].sort((x, y) => x - y)).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); // input not mutated
  });

  it("different seeds diverge", () => {
    expect(nextFloat(createRngState("a")).value).not.toBe(
      nextFloat(createRngState("b")).value,
    );
  });
});
