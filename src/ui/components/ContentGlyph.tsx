import { artVariant } from '../../presentation/content-art';
/** Decorative procedural sigil; adjacent text provides the accessible name. */
export function ContentGlyph({id,kind}:{id:string;kind:'relic'|'event'}) {
 const v=artVariant(id);const point=12+v*2;
 return <svg className={`content-glyph glyph-${kind}`} viewBox="0 0 64 64" aria-hidden="true" focusable="false"><circle cx="32" cy="32" r="28"/><path d={`M32 5 L${point} 32 L32 59 L${64-point} 32 Z`}/><circle cx="32" cy="32" r={5+v%4}/><path d={`M8 32 H${point} M${64-point} 32 H56 M32 8 V24 M32 40 V56`}/></svg>;
}
