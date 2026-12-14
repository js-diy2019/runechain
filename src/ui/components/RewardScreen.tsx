import { ContentGlyph } from './ContentGlyph';
import { getRelicDef } from '../../engine/relics';
import type { RewardChoice } from '../../engine/types';
export function RewardScreen({ choices, onChoose, canEngrave = true }: { choices: RewardChoice[]; canEngrave?: boolean; onChoose: (id: string) => void }) {
  return <section className="reward"><span className="eyebrow">VICTORY</span><h2>Choose a reward</h2><p>Choose one to continue your journey.</p><div className="reward-list">{choices.map(c => <button key={c.id} disabled={(c.kind === 'relic' && !c.relicId) || (c.kind === 'engrave' && !canEngrave)} onClick={() => onChoose(c.id)}>{c.relicId && <ContentGlyph kind="relic" id={c.relicId}/>}<strong>{c.label}</strong><span>{c.description}</span>{c.relicId && <span>Rarity: {getRelicDef(c.relicId)?.rarity}</span>}</button>)}</div></section>;
}
