import type { GameEvent } from '../../engine/events';
function describe(e: GameEvent): string {
  const icons={fire:'▲',frost:'■',arcane:'◆',void:'●'};
  switch(e.type) {
    case 'RUN_STARTED': return `Run started with seed ${e.seed}.`;
    case 'COMBAT_STARTED': return `${e.enemyName} appears (${e.enemyHp} HP, ${e.enemyAttack} attack).`;
    case 'TILE_PLAYED': return `Tile ${e.tileId} played ${e.end}; ${e.damage} tile damage (chain ${e.chainLength}).`;
    case 'REACTION': return `${e.echoed?'Echo: ':''}${icons[e.element]} ${e.element} reaction: ${e.damage ?? 0} damage, ${e.burnApplied ?? 0} Burn, ${e.block ?? 0} Block, ${e.drawn ?? 0} drawn, ${e.selfDamage ?? 0} self-damage; placement total ${e.totalDamage ?? 0}.`;
    case 'ENEMY_DAMAGED': return e.source === 'tile' ? '' : `${e.source}: enemy${e.enemyId ? ` ${e.enemyId}` : ''} takes ${e.amount} damage.`;
    case 'PLAYER_DAMAGED': return `${e.source}: you lose ${e.amount} HP.`;
    case 'EVENT_OPENED': return `Encountered ${e.name}.`;
    case 'EVENT_CHOSEN': return `Event choice: ${e.choiceId}.`;
    case 'CURSE_REMOVED': return `Removed Blight ${e.curseId} (${e.tileId}).`;
    case 'PLAYER_HEALED': return `Healed ${e.amount} HP.`;
    case 'GOLD_SPENT': return `Spent ${e.amount} gold.`;
    case 'BLOCK_GAINED': return `Gained ${e.amount} Block.`;
    case 'BURN_APPLIED': return `Enemy Burn: ${e.stacks}.`;
    case 'BURN_TICKED': return `Burn deals ${e.damage}; ${e.remainingStacks} stacks remain.`;
    case 'TILE_DRAWN': return `Drew ${e.count} tile(s).`;
    case 'CURSE_GAINED': return `Gained Blight ${e.curseId} (${e.tileId}).`;
    case 'CURSE_TRIGGERED': return `Blight ${e.curseId}: ${e.hpCost} HP cost, ${e.chainPenalty} chain penalty.`;
    case 'CHAIN_RESET': return `No unplayed tile could connect; ${e.count} chained tiles returned to discard.`;
    case 'TILE_DISCARDED': return `Discarded ${e.tileId}.`;
    case 'ENEMY_ATTACKED': return `Enemy${e.enemyId ? ` ${e.enemyId}` : ''} attacks for ${e.attack}: ${e.blocked} blocked, ${e.damage} HP lost.`;
    case 'TURN_ENDED': return `Turn ${e.turn} begins.`;
    case 'ENEMY_DIED': return `${e.enemyName} defeated.`;
    case 'REWARD_OFFERED': return 'Choose a reward.';
    case 'REWARD_CHOSEN': return `Selected ${e.kind} reward.`;
    case 'PLAYER_DIED': return 'You were defeated.';
    case 'TILE_ENGRAVED': return `Engraved ${e.tileId} with ${e.engravingId}.`;
    case 'ENEMY_HEALED': return `Enemy heals ${e.amount} HP.`;
    case 'PLAYER_WEAKENED': return `You gain ${e.amount} Weakness for your next tile.`;
    case 'PHASE_CHANGE': return `Boss phase ${e.phase}: attacks for ${e.intent}.`;
    case 'MAP_NODE_CHOSEN': return `Entered ${e.nodeType}.`;
    case 'GOLD_GAINED': return `Gained ${e.amount} gold.`;
    case 'RELIC_GAINED': return `Gained relic ${e.relicId}.`;
    case 'STRENGTH_GAINED': return `Gained ${e.amount} Strength.`;
    case 'SHOP_PURCHASE': return `Purchased ${e.offerId} for ${e.price} gold.`;
    case 'NODE_COMPLETED': return `Completed ${e.nodeType}.`;
    case 'RUN_WON': return 'Run victory!';
    case 'COMMAND_REJECTED': return e.reason;
  }
}
export function CombatLog({ events }: { events: GameEvent[] }) {
  const lines = events.map(describe).filter(Boolean).slice(-20).reverse();
  return <section className="log"><details open><summary>Combat log (last 20 events)</summary><ol aria-live="polite">{lines.map((line, i) => <li key={i}>{line}</li>)}</ol></details></section>;
}
