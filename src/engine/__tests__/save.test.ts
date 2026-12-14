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

it('migrates a v3 combat to v4 without rerolling or losing its encounter', async () => {
  const {migrateV3}=await import('../save');const original=createRun('v3-migration');original.phase='combat';original.enemy.hp=17;
  const legacy={...original,version:3};const migrated=migrateV3(JSON.stringify(legacy));
  expect(migrated.version).toBe(4);expect(migrated.contentVersion).toBe(1);expect(migrated.eventState).toEqual({activeId:null,seenIds:[]});
  expect(migrated.rngState).toBe(original.rngState);expect(migrated.hand).toEqual(original.hand);expect(migrated.enemies).toHaveLength(1);expect(migrated.enemies![0].hp).toBe(17);
  expect(deserializeState(serializeState(migrated))).toEqual(migrated);
  expect(()=>migrateV3('{bad')).toThrow();expect(()=>migrateV3(JSON.stringify({...legacy,hand:null}))).toThrow();
});
