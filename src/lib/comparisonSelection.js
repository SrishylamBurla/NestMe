export const MAX_COMPARISON_IDS = 4;

// Browser-side normalization only. The public API independently validates
// every supplied ID and rejects requests beyond its maximum.
export function normalizeCompareIds(values) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values
    .filter(id => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id))
    .map(id => id.toLowerCase()))].slice(0, MAX_COMPARISON_IDS);
}

export function comparisonQuery(ids) {
  return new URLSearchParams(normalizeCompareIds(ids).map(id => ["id", id])).toString();
}
