import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { applicableRadius, brokerDot, brokerRadius, dotRecordRadius, radiusBand, recommendedRadius } from './policyRules.ts';

test('reads the DOT number and radius from the broker information', () => {
  assert.equal(brokerDot({ insured: { usDOTNumber: 'USDOT 3184527' } }), '3184527');
  assert.equal(brokerDot({ insured: {}, acordDetails: { form127: { usdotNumber: '12 34' } } }), '1234');
  assert.equal(brokerRadius({ acordDetails: { form127: { radiusOfOperations: '350 mi' } } })?.miles, 350);
  assert.equal(brokerRadius({ insured: { radiusOfOperations: 'Local' } })?.miles, 100);
  assert.equal(brokerRadius({ insured: { radiusOfOperations: 'Regional' } })?.miles, 500);
  assert.equal(brokerRadius({ insured: { radiusOfOperations: 'LongHaul' } })?.miles, 600);
  assert.equal(brokerRadius({ insured: {} }), null);
});

test('recommends a radius and lets the underwriter override it', () => {
  assert.equal(recommendedRadius(600, 400)?.use, 'declared');
  assert.equal(recommendedRadius(300, 400)?.use, 'dot');
  assert.equal(recommendedRadius(400, 400)?.use, 'dot');
  assert.equal(applicableRadius(600, 400)?.miles, 600);
  assert.equal(applicableRadius(600, 400, 'dot')?.miles, 400);
  assert.equal(applicableRadius(600, 400)?.discrepancy, true);
  assert.equal(applicableRadius(0, 0), null);
});

test('maps miles to the requirement answer and simulates the DOT record', () => {
  assert.equal(radiusBand(99), 'Local (under 100 mi)');
  assert.equal(radiusBand(500), 'Intermediate (100–500 mi)');
  assert.equal(radiusBand(501), 'Long haul (over 500 mi)');
  assert.equal(dotRecordRadius('3184527'), 760);
});
