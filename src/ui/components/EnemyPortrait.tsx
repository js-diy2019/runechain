import { ENEMY_DEFS } from '../../engine/enemies';
/** Layered vector silhouettes. Their distinctive shapes are derived from content IDs. */
export default function EnemyPortrait({id,name}:{id:string;name:string}) {
 const index=ENEMY_DEFS.findIndex(enemy=>enemy.id===id);
 const variant=index<0?ENEMY_DEFS.length:index;
 const horn=(variant%7)*2;const eyes=13+(variant%3)*3;const shoulders=10+Math.floor(variant/7)*3;
 return <svg className="enemy-portrait" viewBox="0 0 100 100" role="img" aria-label={`${name} portrait`}><circle cx="50" cy="50" r="46" className="portrait-halo"/><path className="portrait-shadow" d={`M${50-shoulders} 39 L${18-horn} 16 L37 24 Q50 8 63 24 L${82+horn} 16 L${50+shoulders} 39 Q79 58 76 82 Q50 96 24 82 Q21 58 ${50-shoulders} 39Z`}/><path className="portrait-mask" d="M31 42 Q50 29 69 42 L66 69 L50 80 L34 69Z"/><path className="portrait-eyes" d={`M${50-eyes} 50 L${46} 55 L${50-eyes} 57 Z M${50+eyes} 50 L54 55 L${50+eyes} 57 Z`}/><path className="portrait-detail" d="M42 66 L50 71 L58 66"/></svg>;
}
