import { describe, expect, it } from 'vitest';
import { createRun, executeCommand } from '../engine';
import { serializeState, deserializeState } from '../save';
import { nextFloat } from '../rng';
import { createHash } from 'node:crypto';
import type { Element, GameCommand, RunState } from '../types';
import { makeState, makeTile } from './helpers';

function reactionState(element: Element): RunState {
  const previous = makeTile('previous', 1, 'neutral', 3, element);
  const next = makeTile('next', 3, element, 2, 'neutral');
  return makeState({ chain: [{ tileId: previous.id, left: previous.a, right: previous.b }], hand: [next], enemy: { name: 'test', hp: 100, maxHp: 100, attack: 6, burnStacks: 0 } });
}
function play(s: RunState) { return executeCommand(s, {type: 'PLAY_TILE', tileId: 'next', end: 'right'}); }

describe('combat', () => {
  it('first tile never reacts, and tile damage uses length after placement', () => {
    const tile = makeTile('first', 3, 'fire', 3, 'fire');
    const r = executeCommand(makeState({hand: [tile]}), {type: 'PLAY_TILE', tileId: tile.id, end: 'left'});
    expect(r.state.enemy.hp).toBe(28);
    expect(r.events.some(e => e.type === 'REACTION')).toBe(false);
  });
  it('fire adds damage and burn; cinder crown augments it', () => {
    const s = reactionState('fire'); s.relics = ['cinder-crown'];
    const r = play(s);
    expect(r.state.enemy.hp).toBe(87); // 3+2+2 + 6
    expect(r.state.enemy.burnStacks).toBe(1);
  });
  it('frost gains block, modified by frost heart', () => {
    const s = reactionState('frost'); s.relics = ['frost-heart'];
    expect(play(s).state.player.block).toBe(5);
  });
  it('arcane draws a tile', () => {
    const s = reactionState('arcane'); const drawn = s.deck[s.deck.length - 1];
    expect(play(s).state.hand).toEqual([drawn]);
  });
  it('void damages enemy and player', () => {
    const r = play(reactionState('void'));
    expect(r.state.enemy.hp).toBe(88);
    expect(r.state.player.hp).toBe(49);
  });
  it('heavy pips modifies actual tile damage', () => {
    const s = reactionState('neutral'); s.hand = [makeTile('next', 3, 'neutral', 6, 'neutral')]; s.relics = ['heavy-pips'];
    expect(play(s).state.enemy.hp).toBe(87);
  });
  it('burn ticks before attacks and decays each turn', () => {
    const s = reactionState('fire'); s.enemy.burnStacks = 2;
    const a = executeCommand(s, {type: 'END_TURN'}).state;
    expect(a.enemy.hp).toBe(96); expect(a.enemy.burnStacks).toBe(1);
    const b = executeCommand(a, {type: 'END_TURN'}).state;
    expect(b.enemy.hp).toBe(94); expect(b.enemy.burnStacks).toBe(0);
    expect(executeCommand(b, {type: 'END_TURN'}).state.enemy.hp).toBe(94);
  });
  it('burn killing enemy stops its attack', () => {
    const s = reactionState('fire'); s.enemy.hp = 2; s.enemy.burnStacks = 1;
    const r = executeCommand(s, {type: 'END_TURN'});
    expect(r.state.phase).toBe('reward'); expect(r.state.player.hp).toBe(50);
  });
  it('block absorbs attack and expires after attack', () => {
    const s = reactionState('frost'); s.player.block = 4;
    const r = executeCommand(s, {type: 'END_TURN'});
    expect(r.state.player.hp).toBe(48); expect(r.state.player.block).toBe(0);
  });
  it('discards only once per turn, then resets', () => {
    const s = createRun('discard');
    const a = executeCommand(s, {type: 'DISCARD_TILE', tileId: s.hand[0].id});
    expect(a.state.hand).toHaveLength(5);
    const b = executeCommand(a.state, {type: 'DISCARD_TILE', tileId: a.state.hand[0].id});
    expect(b.state).toBe(a.state); expect(b.events[0].type).toBe('COMMAND_REJECTED');
    const c = executeCommand(a.state, {type: 'END_TURN'}).state;
    expect(executeCommand(c, {type: 'DISCARD_TILE', tileId: c.hand[0].id}).events[0].type).toBe('TILE_DISCARDED');
  });
  it('rejects unknown or already played tiles and illegal ends without mutation', () => {
    const s = createRun('hand'); const id = s.hand[0].id;
    expect(executeCommand(s, {type:'PLAY_TILE',tileId:'missing',end:'left'}).state).toBe(s);
    const a = executeCommand(s, {type:'PLAY_TILE',tileId:id,end:'left'}).state;
    expect(executeCommand(a, {type:'PLAY_TILE',tileId:id,end:'right'}).state).toBe(a);
    const bad = makeTile('bad', 0, 'neutral', 0, 'neutral');
    const b = reactionState('fire'); b.hand = [bad];
    expect(executeCommand(b, {type:'PLAY_TILE',tileId:'bad',end:'right'}).state).toBe(b);
  });
  it('wins, offers three rewards, and starts a stronger combat', () => {
    const s = reactionState('fire'); s.enemy.hp = 1;
    const a = play(s).state;
    expect(a.phase).toBe('reward'); expect(a.rewardChoices).toHaveLength(3);
    const b = executeCommand(a, {type: 'CHOOSE_REWARD', rewardId: 'reward-tile'}).state;
    expect(b.phase).toBe('combat'); expect(b.enemy.maxHp).toBe(45); expect(b.enemy.attack).toBe(7);
    expect(b.collection).toHaveLength(13); expect(b.chain).toHaveLength(0);
  });
  it('offers an unavailable relic choice when all are owned', () => {
    const s = reactionState('fire'); s.enemy.hp = 1; s.relics = ['cinder-crown','frost-heart','heavy-pips'];
    const a = play(s).state;
    expect(a.rewardChoices.map(c => c.kind)).toEqual(['tile','heal','relic']);
    expect(executeCommand(a,{type:'CHOOSE_REWARD',rewardId:'reward-relic'}).events[0].type).toBe('COMMAND_REJECTED');
  });
  it('player death is defeat, including simultaneous void death', () => {
    const s = reactionState('void'); s.player.hp = 1; s.enemy.hp = 1;
    const a = play(s).state; expect(a.phase).toBe('defeat');
    const b = reactionState('fire'); b.player.hp = 1;
    expect(executeCommand(b, {type: 'END_TURN'}).state.phase).toBe('defeat');
    expect(executeCommand(a, {type: 'RESTART_RUN',seed:'new'}).state.phase).toBe('combat');
  });
});

describe('determinism', () => {
  it('same seed and commands give the same state hash', () => {
    const run = () => {
      let s = createRun('determinism');
      const commands: GameCommand[] = [ {type:'PLAY_TILE',tileId:s.hand[0].id,end:'right'}, {type:'END_TURN'}, {type:'END_TURN'} ];
      for (const command of commands) s = executeCommand(s, command).state;
      return createHash('sha256').update(serializeState(s)).digest('hex');
    };
    expect(run()).toBe(run());
  });
  it('save/load preserves the next random number and subsequent reshuffle', () => {
    const s = createRun('save'); s.discard = s.deck; s.deck = [];
    const loaded = deserializeState(serializeState(s)); expect(loaded).not.toBeNull();
    expect(nextFloat(loaded!.rngState)).toEqual(nextFloat(s.rngState));
    const command: GameCommand = {type:'DISCARD_TILE',tileId:s.hand[0].id};
    expect(executeCommand(loaded!,command)).toEqual(executeCommand(s,command));
  });
});

describe('end-to-end run flow', () => {
  it('plays a seeded victory, reloads the reward, fights a stronger enemy, loses, and restarts', () => {
    let s = createRun('milestone-1');
    for (let turn = 0; turn < 12 && s.phase === 'combat'; turn++) {
      // Play all currently legal tiles. The engine, not the test, decides orientation.
      let madePlay = true;
      while (madePlay && s.phase === 'combat') {
        madePlay = false;
        for (const t of s.hand) {
          for (const end of ['left', 'right'] as const) {
            const r = executeCommand(s, {type:'PLAY_TILE',tileId:t.id,end});
            if (r.state !== s) { s = r.state; madePlay = true; break; }
          }
          if (madePlay) break;
        }
      }
      if (s.phase === 'combat') s = executeCommand(s, {type:'END_TURN'}).state;
    }
    expect(s.phase).toBe('reward');
    const loaded = deserializeState(serializeState(s));
    expect(loaded).toEqual(s);
    s = executeCommand(loaded!, {type:'CHOOSE_REWARD', rewardId:'reward-heal'}).state;
    expect(s.enemy.maxHp).toBe(45); expect(s.enemy.attack).toBe(7);
    while (s.phase === 'combat') s = executeCommand(s, {type:'END_TURN'}).state;
    expect(s.phase).toBe('defeat');
    s = executeCommand(s, {type:'RESTART_RUN', seed:'milestone-1'}).state;
    expect(s.phase).toBe('combat'); expect(s.enemy.maxHp).toBe(35); expect(s.player.hp).toBe(50);
  });
});
