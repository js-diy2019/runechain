/** Procedural artwork is shared by catalog entries, not fetched from the network.
 * Paths are relative to src/tools/validate-content.ts for build-time validation. */
export const CONTENT_ART={
  enemy:'../ui/components/EnemyPortrait.tsx',
  event:'../ui/components/ContentGlyph.tsx',
  relic:'../ui/components/ContentGlyph.tsx',
  engraving:'../ui/components/TileView.tsx',
  curse:'../ui/components/TileView.tsx',
} as const;
export type ContentArtKind=keyof typeof CONTENT_ART;
/** Stable geometric variant; independent of catalog order or gameplay randomness. */
export function artVariant(id:string):number {
 let hash=2166136261;
 for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619);
 return (hash>>>0)%8;
}
