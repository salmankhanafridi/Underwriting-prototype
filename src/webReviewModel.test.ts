import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { applyOverride, declineEmailDraft, estimateClaims, riskLevel, runWebReview, shouldDecline } from './webReviewModel.ts';
import type { Indicator, WebReviewResult } from './webReviewModel.ts';

const bad = (id: string, claimWeight: number): Indicator => ({ id, kind: 'bad', title: `Bad ${id}`, detail: 'd', source: 'OSHA', sourceUrl: 'https://example.com', date: '2026-01-01', claimWeight });
const good = (id: string): Indicator => ({ id, kind: 'good', title: `Good ${id}`, detail: 'd', source: 'Google reviews', sourceUrl: 'https://example.com', date: '2026-01-01', claimWeight: 0 });
const result = (estimatedClaims: number): WebReviewResult => ({
  scannedAt: '2026-12-08T09:00', sources: ['OSHA'], indicators: [], estimatedClaims, risk: riskLevel(estimatedClaims), reasoning: 'r'
});

test('risk levels', () => {
  assert.equal(riskLevel(1), 'Low');
  assert.equal(riskLevel(3), 'Moderate');
  assert.equal(riskLevel(4), 'High');
});

test('decline at exactly 4 estimated claims, not at 3, not when overridden', () => {
  assert.equal(shouldDecline(result(3)), false);
  assert.equal(shouldDecline(result(4)), true);
  assert.equal(shouldDecline(applyOverride(result(4), 'Broker supplied clean loss runs', 'Elena Rostova', '2026-12-08T10:00')), false);
});

test('override needs a reason', () => {
  assert.throws(() => applyOverride(result(4), '   ', 'Elena Rostova', '2026-12-08T10:00'));
});

test('estimate counts only bad indicators', () => {
  assert.equal(estimateClaims([good('a'), bad('b', 1.4), bad('c', 1)]), 2);
  assert.equal(estimateClaims([good('a')]), 0);
});

test('unknown case falls back to a clean result', () => {
  const r = runWebReview('UNKNOWN-1', 'Acme Co', '2026-12-08T09:00');
  assert.equal(r.risk, 'Low');
  assert.equal(r.estimatedClaims, 0);
});

test('decline email names the insured and the claim count', () => {
  const text = declineEmailDraft('Acme Co', 'Grant Miller', result(4));
  assert.match(text, /Acme Co/);
  assert.match(text, /4/);
  assert.match(text, /Grant/);
});
