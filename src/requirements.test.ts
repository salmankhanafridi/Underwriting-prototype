import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { blockingRequirements, brokerQuestion, buildRequirements, recordRequirementChange, requirementResolution, validateRequirement } from './requirements.ts';
import type { RequirementCase } from './requirements.ts';

const sample: RequirementCase = {
  product: 'Business Auto',
  lineCode: 'AUTOB',
  insured: { name: 'Example', proposedState: 'TX', naics: '484121 - Trucking', address: '100 Main St', effectiveDate: '2026-12-01', lossRatio: 25, yearsInBusiness: 2 },
  requestedCoverages: [
    { coverageCode: 'AUTO_LIABILITY', limit: '$1,000,000' },
    { coverageCode: 'AUTO_LIABILITY', limit: '$1,000,000' },
    { coverageCode: 'PHYSICAL_DAMAGE' }
  ],
  acordDetails: { vehicles: [{ vehicleNumber: 1, vin: 'VIN-1' }, { vehicleNumber: 2 }] },
  triage: [
    { field: 'Industry / NAICS', brokerVal: '484121', globalVal: '484110', govVal: '484121', status: 'Mismatch' },
    { field: 'Prior losses', brokerVal: 'One claim', globalVal: 'N/A', govVal: 'One claim', status: 'Match' }
  ]
};

test('builds deduplicated coverage and per-risk requirements with conditional and conflict findings', () => {
  const requirements = buildRequirements(sample);
  assert.equal(requirements.filter((item) => item.id === 'coverage:AUTO_LIABILITY:limit').length, 1);
  assert.equal(requirements.find((item) => item.id === 'industry')?.status, 'Conflicting');
  assert.equal(requirements.find((item) => item.id === 'industry')?.sources.length, 4);
  assert.equal(requirements.find((item) => item.id === 'vehicle:1:vin')?.status, 'Missing');
  assert.equal(requirements.find((item) => item.id === 'business-plan')?.stage, 'Risk Assessment');
  assert.match(requirements.find((item) => item.id === 'post-bind-document')?.context || '', /2026-12-31/);
});

test('validates corrections and blocks only mandatory requirements due at the requested stage', () => {
  const overrides = {
    industry: { value: '484121', source: 'Broker response' },
    'vehicle:1:vin': { value: 'VIN-2', source: 'Document review' },
    'business-plan': { value: 'Received', source: 'Broker response' },
    'coverage:PHYSICAL_DAMAGE:limit': { value: 'invalid' },
    'previous-insurer': { status: 'Not Applicable' as const, waived: true },
    'binding-authorization': { status: 'Not Applicable' as const, waived: true }
  };
  const requirements = buildRequirements(sample, overrides);
  assert.equal(requirements.find((item) => item.id === 'industry')?.status, 'Mapped & Validated');
  assert.equal(requirements.find((item) => item.id === 'coverage:PHYSICAL_DAMAGE:limit')?.status, 'Invalid');
  assert.deepEqual(blockingRequirements(requirements, ['Eligibility', 'Risk Assessment']), []);
  assert.deepEqual(blockingRequirements(requirements, ['Pre-Quote']).map((item) => item.id), ['coverage:PHYSICAL_DAMAGE:limit']);
  assert.deepEqual(blockingRequirements(requirements, ['Pre-Bind']).map((item) => item.id), ['binding-authorization']);
  assert.equal(requirements.find((item) => item.id === 'post-bind-document')?.status, 'Missing');
});

test('detects conflicting limits and preserves a recorded pending broker request', () => {
  const caseItem: RequirementCase = {
    ...sample,
    requestedCoverages: [{ coverageCode: 'CARGO', limit: '$100,000' }, { coverageCode: 'CARGO', limit: '$250,000' }]
  };
  assert.equal(buildRequirements(caseItem).find((item) => item.id === 'coverage:CARGO:limit')?.status, 'Conflicting');
  const pending = buildRequirements(caseItem, { 'coverage:CARGO:limit': { status: 'Awaiting Broker', note: 'Local task' } });
  assert.equal(pending.find((item) => item.id === 'coverage:CARGO:limit')?.status, 'Awaiting Broker');
  assert.equal(blockingRequirements(pending, ['Pre-Quote']).length, 1);
});

test('creates targeted questions from conflicts, invalid values and document gaps', () => {
  const requirements = buildRequirements(sample, { 'loss-ratio': { value: '150%' } });
  const conflict = requirements.find((item) => item.id === 'industry')!;
  const invalid = requirements.find((item) => item.id === 'loss-ratio')!;
  const document = requirements.find((item) => item.id === 'business-plan')!;
  assert.match(brokerQuestion(conflict), /Sample global comparison: 484110/);
  assert.match(brokerQuestion(invalid), /150%.*Percentage from 0 to 100/);
  assert.equal(brokerQuestion(document), 'Please provide Business plan for new venture.');
  assert.equal(requirementResolution(document), 'Request supporting document');
  assert.equal(validateRequirement('100%', 'percentage'), true);
  assert.equal(validateRequirement('100.1%', 'percentage'), false);
  assert.equal(validateRequirement('$1,00', 'currency'), false);
});

test('preserves original sources and audit history when recording and reopening a correction', () => {
  const corrected = recordRequirementChange(undefined, { value: '484110', source: 'Sample global comparison' }, {
    at: '2026-01-01T00:00:00Z', actor: 'Underwriter', action: 'Selected source', previousValue: sample.insured.naics, value: '484110'
  });
  const waived = recordRequirementChange(corrected, { status: 'Not Applicable', waived: true }, {
    at: '2026-01-02T00:00:00Z', actor: 'Underwriter', action: 'Waived optional requirement'
  });
  const reopened = recordRequirementChange(waived, { status: undefined, waived: false }, {
    at: '2026-01-03T00:00:00Z', actor: 'Underwriter', action: 'Reopened requirement'
  });
  const item = buildRequirements(sample, { industry: reopened }).find((requirement) => requirement.id === 'industry')!;
  assert.equal(item.value, '484110');
  assert.equal(item.mappedSource, 'Sample global comparison');
  assert.equal(item.sources[0].value, sample.insured.naics);
  assert.equal(item.history?.length, 3);
  assert.equal(sample.insured.naics, '484121 - Trucking');
});

test('simulated report requires prerequisites and never blocks underwriting', () => {
  const pending = buildRequirements(sample).find((item) => item.id === 'demo-external-report')!;
  assert.equal(pending.status, 'Awaiting External Data');
  assert.equal(blockingRequirements([pending], ['Risk Assessment']).length, 0);
  const withoutState = buildRequirements({ ...sample, insured: { ...sample.insured, proposedState: '' } }).find((item) => item.id === 'demo-external-report')!;
  assert.equal(withoutState.status, 'Missing');
  const completed = buildRequirements(sample, { 'demo-external-report': {
    value: 'Demo report ready for manual review', source: 'Simulated integration', status: 'Low Confidence'
  } }).find((item) => item.id === 'demo-external-report')!;
  assert.equal(completed.status, 'Low Confidence');
  assert.equal(completed.mappedSource, 'Simulated integration');
});
