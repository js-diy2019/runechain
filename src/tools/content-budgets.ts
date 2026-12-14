/** Provisional per-encounter maxima at difficulty zero, not balance acceptance targets.
 * Aggregate HP/attack is checked against the strongest eligible duplicated group. */
export const ENCOUNTER_BUDGETS=[
 {maxHp:100,maxAttack:25},
 {maxHp:150,maxAttack:35},
 {maxHp:200,maxAttack:40},
] as const;
