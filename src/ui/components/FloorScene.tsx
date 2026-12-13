/** Decorative, lazily-loaded floor atmosphere. No gameplay state is changed. */
export default function FloorScene({floor}:{floor:number}) {
 return <div className={`floor-scene floor-${floor}`} aria-hidden="true"><svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice"><defs><pattern id="rune-grid" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M40 5 L75 40 L40 75 L5 40 Z M40 18 V62 M18 40 H62"/></pattern></defs><rect width="400" height="400" fill="url(#rune-grid)"/></svg></div>;
}
