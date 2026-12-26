import assert from 'node:assert/strict';
import { test } from 'node:test';
import { revisedPremiums } from './premiumRevision.ts';

const lines = [{ code: 'A', premium: 5200 }, { code: 'B', premium: 3100 }, { code: 'C', premium: 4800 }];
const total = (p: Record<string, number>) => Object.values(p).reduce((a, b) => a + b, 0);

test('first round moves 7% towards a low target', () => {
  assert.equal(total(revisedPremiums(lines, 11000, 1)), 12200);
});

test('never goes below the target', () => {
  assert.equal(total(revisedPremiums(lines, 12900, 1)), 12900);
});

test('last round moves less, and the lines add up', () => {
  const second = revisedPremiums(lines, 1000, 2);
  assert.equal(total(second), 12700);
  assert.ok(second.A < 5200 && second.B < 3100 && second.C < 4800);
});
