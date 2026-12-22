// intake-basis.js - A draft level's basis tag in words (gen-3.4). PURE, zero imports.
//
// Shared by the pre-call brief (intake-brief.js) and the advisor page's
// "From the intake" panel (src/intake-summary.js), so the advisor page doesn't
// load the whole question model. The wording is config.brief.basis in
// intake-config.js; the tags themselves come from intake-model.js
// (BASIS_ORDER: implied, self, confirmed, detail).

/**
 * @param basis  'detail' | 'confirmed' | 'implied' | 'self' (anything else: '')
 * @param from   for 'implied': the answer it was implied from, if known
 * @param labels INTAKE_CONFIG.brief.basis
 * @returns e.g. "self-reported", "implied from: <answer>"
 */
export function formatBasis(basis, from, labels) {
  if (!basis || !labels) return '';
  if (basis === 'implied') return from ? String(labels.implied).replace('{from}', from) : labels.impliedNoSource;
  return labels[basis] || '';
}
