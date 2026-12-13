import { describe, expect, it } from "vitest";
import { createRun, executeCommand } from "../engine";
import { deserializeState, serializeState } from "../save";

describe("save/load", () => {
  it("round-trips a run state", () => {
    const state = createRun("save-seed");
    const restored = deserializeState(serializeState(state));
    expect(restored).toEqual(state);
  });

  it("produces an identical next state after load (including RNG)", () => {
    let state = createRun("save-seed");
    state = executeCommand(state, {
      type: "PLAY_TILE",
      tileId: state.hand[0].id,
      end: "right",
    }).state;

    const restored = deserializeState(serializeState(state));
    expect(restored).not.toBeNull();

    const a = executeCommand(state, { type: "END_TURN" });
    const b = executeCommand(restored as NonNullable<typeof restored>, { type: "END_TURN" });
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
    expect(a.events).toEqual(b.events);
  });

  it("rejects malformed saves", () => {
    expect(deserializeState("not json")).toBeNull();
    expect(deserializeState("{}")).toBeNull();
    expect(deserializeState(JSON.stringify({ version: 999 }))).toBeNull();
    expect(deserializeState(JSON.stringify({ version: 1 }))).toBeNull();
    const partial = { ...createRun("bad"), discard: null };
    expect(deserializeState(JSON.stringify(partial))).toBeNull();
  });
});
