import { describe, expect, it } from "vitest";
import {
  applyFireReactionBonus,
  applyFrostBlockBonus,
  applyTileDamageBonus,
  RELIC_DEFS,
} from "../relics";
import { makeTile } from "./helpers";

describe("relics", () => {
  it("keeps the original three relics among forty-two", () => {
    expect(RELIC_DEFS).toHaveLength(42);
    expect(RELIC_DEFS.map(r=>r.id)).toEqual(expect.arrayContaining(["cinder-crown", "frost-heart", "heavy-pips"]));
  });

  it("cinder-crown adds +3 fire reaction damage", () => {
    expect(applyFireReactionBonus(["cinder-crown"], 3)).toBe(6);
    expect(applyFireReactionBonus([], 3)).toBe(3);
  });

  it("frost-heart adds +2 frost block", () => {
    expect(applyFrostBlockBonus(["frost-heart"], 3)).toBe(5);
    expect(applyFrostBlockBonus([], 3)).toBe(3);
  });

  it("heavy-pips adds +2 damage to tiles containing a 6", () => {
    const withSix = makeTile("t", 6, "neutral", 1, "neutral");
    const withSixB = makeTile("t", 1, "neutral", 6, "neutral");
    const without = makeTile("t", 5, "neutral", 1, "neutral");
    expect(applyTileDamageBonus(["heavy-pips"], withSix, 10)).toBe(12);
    expect(applyTileDamageBonus(["heavy-pips"], withSixB, 10)).toBe(12);
    expect(applyTileDamageBonus(["heavy-pips"], without, 10)).toBe(10);
  });

  it("ignores unknown relic ids", () => {
    expect(applyFireReactionBonus(["nope"], 3)).toBe(3);
    expect(applyFrostBlockBonus(["nope"], 3)).toBe(3);
    expect(applyTileDamageBonus(["nope"], makeTile("t", 6, "neutral", 1, "neutral"), 10)).toBe(10);
  });
});
