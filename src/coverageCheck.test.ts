import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkCoverage } from './coverageCheck.ts';

const products = [
  { id: 'lha', name: 'Long Haul', carrier: 'A', states: ['TX'], coverages: [{ code: 'AL', name: 'Auto liability' }, { code: 'MTC', name: 'Cargo' }] },
  { id: 'fp', name: 'Fleet', carrier: 'B', states: ['TX', 'OK'], coverages: [{ code: 'AL', name: 'Auto liability' }] }
];

test('one product offering everything is a match', () => {
  const result = checkCoverage(['AUTO_LIABILITY', 'MOTOR_TRUCK_CARGO'], 'TX', products);
  assert.equal(result.status, 'match');
  assert.deepEqual(result.matches.map((p) => p.id), ['lha']);
});

test('a coverage no product offers is not a match', () => {
  const result = checkCoverage(['REEFER_BREAKDOWN'], 'TX', products);
  assert.equal(result.status, 'no-match');
  assert.deepEqual(result.unavailable, ['REEFER_BREAKDOWN']);
});

test('products outside the insured state do not count', () => {
  assert.equal(checkCoverage(['MOTOR_TRUCK_CARGO'], 'OK', products).status, 'no-match');
});

test('no requested coverage means nothing to validate', () => {
  assert.equal(checkCoverage([], 'TX', products).status, 'none');
});
