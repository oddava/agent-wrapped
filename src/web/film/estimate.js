// The report's estimate formatter (two significant figures), imported from its one source so the film can never drift
// from the report or the share card (decision: one rounding rule). Browser-safe: dataset.ts's runtime imports are pure.
export { estimate } from '../../analytics/dataset.ts';
