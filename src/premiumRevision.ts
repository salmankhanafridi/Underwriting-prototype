// The carrier's made-up answer to a request for a lower premium. Pure, so it can be tested.
const to50 = (n: number) => Math.round(n / 50) * 50;

/** Rounds the carrier will move on price before it stands on its offer. */
export const MAX_ROUNDS = 2;

/**
 * New premium per coverage. The carrier gives up to 7% in the first round and 3%
 * in the last, and never goes below the target it was asked for.
 */
export function revisedPremiums(lines: { code: string; premium: number }[], target: number, round: number): Record<string, number> {
  const current = lines.reduce((sum, l) => sum + l.premium, 0);
  const total = Math.max(target, to50(current * (round === 1 ? 0.93 : 0.97)));
  let left = total;
  return Object.fromEntries(lines.map((l, i) => {
    const premium = i === lines.length - 1 ? left : Math.round((l.premium * total) / current / 10) * 10;
    left -= premium;
    return [l.code, premium];
  }));
}
