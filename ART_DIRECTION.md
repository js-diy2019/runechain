# Runechain art direction — vertical slice

Runechain is a dim, tactile game of carved stone and metal in a ruined shrine. Floor 1 is a charcoal-and-ember forge with gold rune lines; floor 2 shifts toward glacial blue, and floor 3 toward violet darkness. UI surfaces stay dark and text is warm ivory. All UI, vector and floor colors are centralized as CSS custom properties in `src/styles.css`; no color is the only carrier of meaning.

Tiles are procedural SVG, with standard arrangements for zero through six pips and an element name plus a distinct shape (triangle Fire, square Frost, diamond Arcane, circle Void, hexagon Neutral). A gold badge names the engraving. Selected tiles glow and legal chain ends have an outlined glow; native disabled styling remains present. The vector viewBox is designed to scale, and the art avoids external images and fonts. Enemy portraits layer a halo, content-specific horn/shoulder silhouette, mask, eyes and detail; known content IDs get distinct proportions. Floor art and enemy portraits are separate lazy-loaded chunks.

Presentation effects use the event queue: tile snap, chain pulse, numeric damage, Block and Burn cues, boss/phase cards, death and run outcome banners. They are deliberately brief and never block commands. Instant, skip, application reduced motion, and system reduced-motion preference remove or flush motion. Sound is synthesized rather than downloaded: soft pulses for floor ambience, brighter notes for rewards, and low notes for damage. The user controls both buses and mute.

This is a procedural first pass, not a claim of production-quality illustrations, animation direction or mastered music. Real-device readability, color-vision, audio and user playtesting remain to be validated.

M5 adds ID-derived procedural SVG glyphs to event cards and relic displays. The `src/presentation/content-art.ts` manifest records which renderer provides each content category; the validator checks renderer paths and event animation descriptors. The glyphs are a placeholder-quality procedural treatment and have not been manually visually reviewed.
