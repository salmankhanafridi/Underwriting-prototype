// ============================================================================
// COVERAGE VALIDATION · requested coverages against Product Studio releases.
// A request matches only when one product offers every coverage in the
// insured's state. Otherwise the case goes to an alternative agency.
// ============================================================================

export type CheckProduct = { id: string; name: string; carrier: string; states: string[]; coverages: { code: string; name: string }[] };

// Product Studio releases use short codes for the same coverages
const STUDIO_CODES: Record<string, string> = { AL: 'AUTO_LIABILITY', APD: 'PHYSICAL_DAMAGE', MTC: 'MOTOR_TRUCK_CARGO' };
export const studioCode = (code: string) => STUDIO_CODES[code] || code;

export function checkCoverage<P extends CheckProduct>(requested: string[], state: string, products: P[]) {
  const inState = products.filter((p) => p.coverages.length > 0 && p.states.includes(state));
  const rows = inState.map((product) => {
    const offered = new Set(product.coverages.map((c) => studioCode(c.code)));
    return { product, covered: requested.filter((code) => offered.has(code)), missing: requested.filter((code) => !offered.has(code)) };
  });
  rows.sort((a, b) => a.missing.length - b.missing.length);
  const matches = rows.filter((r) => requested.length > 0 && r.missing.length === 0).map((r) => r.product);
  const status: 'match' | 'no-match' | 'none' = !requested.length ? 'none' : matches.length ? 'match' : 'no-match';
  /** Coverages that no product at all offers in this state. */
  const unavailable = requested.filter((code) => rows.every((r) => r.missing.includes(code)));
  return { status, rows, matches, unavailable };
}
