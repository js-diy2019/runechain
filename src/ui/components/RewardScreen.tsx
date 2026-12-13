import type { RewardChoice } from '../../engine/types';
export function RewardScreen({ choices, onChoose }: { choices: RewardChoice[]; onChoose: (id: string) => void }) {
  return <section className="reward"><span className="eyebrow">VICTORY</span><h2>Choose a reward</h2><p>Your next opponent is stronger. Choose one to continue.</p><div className="reward-list">{choices.map(c => <button key={c.id} disabled={c.kind === 'relic' && !c.relicId} onClick={() => onChoose(c.id)}><strong>{c.label}</strong><span>{c.description}</span></button>)}</div></section>;
}
