import type { GameEvent } from '../../engine/events';
function describe(e: GameEvent): string {
  switch(e.type) {
    case 'RUN_STARTED': return `Run started with seed ${e.seed}.`;
    case 'COMBAT_STARTED': return `${e.enemyName} appears (${e.enemyHp} HP, ${e.enemyAttack} attack).`;
    case 'TILE_PLAYED': return `Tile ${e.tileId} played ${e.end}; ${e.damage} tile damage (chain ${e.chainLength}).`;
    case 'REACTION': return `${e.element} reaction!`;
    case 'ENEMY_DAMAGED': return e.source === 'tile' ? '' : `${e.source}: enemy takes ${e.amount} damage.`;
    case 'PLAYER_DAMAGED': return `${e.source}: you lose ${e.amount} HP.`;
    case 'BLOCK_GAINED': return `Gained ${e.amount} Block.`;
    case 'BURN_APPLIED': return `Enemy Burn: ${e.stacks}.`;
    case 'BURN_TICKED': return `Burn deals ${e.damage}; ${e.remainingStacks} stacks remain.`;
    case 'TILE_DRAWN': return `Drew ${e.count} tile(s).`;
    case 'TILE_DISCARDED': return `Discarded ${e.tileId}.`;
    case 'ENEMY_ATTACKED': return `Enemy attacks for ${e.attack}: ${e.blocked} blocked, ${e.damage} HP lost.`;
    case 'TURN_ENDED': return `Turn ${e.turn} begins.`;
    case 'ENEMY_DIED': return `${e.enemyName} defeated.`;
    case 'REWARD_OFFERED': return 'Choose a reward.';
    case 'REWARD_CHOSEN': return `Selected ${e.kind} reward.`;
    case 'PLAYER_DIED': return 'You were defeated.';
    case 'COMMAND_REJECTED': return e.reason;
  }
}
export function CombatLog({ events }: { events: GameEvent[] }) {
  const lines = events.map(describe).filter(Boolean).slice(-12).reverse();
  return <section className="log"><h2>Combat log</h2><ol aria-live="polite">{lines.map((line, i) => <li key={i}>{line}</li>)}</ol></section>;
}
