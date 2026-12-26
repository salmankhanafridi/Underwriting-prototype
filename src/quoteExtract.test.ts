import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractQuote } from './quoteExtract.ts';

const email = `Hi Elena,

Please find our quotation CO-Q-2862 attached.

Quote date: 2026-12-08
Policy type: Motor truck cargo
Policy period: 2027-02-01 to 2028-02-01

- Reefer breakdown: limit $100,000, deductible $2,500, requested premium $5,500, quoted premium $5,200
- Contingent cargo: limit $100,000, deductible none, requested premium not stated, quoted premium $3,100

Total premium $8,300
Taxes and fees:
- Policy fee: $250.00
- Surplus lines tax (4.85%): $414.68
Total amount due $8,964.68
Minimum earned premium: 25%

Quote valid until 2027-01-07.

Exclusions:
- Wear and tear.
- War.

Subjectivities before binding:
- Signed application.`;
const names: Record<string, string> = { REEFER: 'Reefer breakdown', CARGO: 'Contingent cargo', POLLUTION: 'Pollution' };

test('reads the quote details from the email', () => {
  const quote = extractQuote(email, ['REEFER', 'CARGO'], (code) => names[code]);
  assert.equal(quote.number, 'CO-Q-2862');
  assert.equal(quote.validUntil, '2027-01-07');
  assert.equal(quote.periodTo, '2028-02-01');
  assert.equal(quote.total, 8300);
  assert.equal(quote.totalDue, 8964.68);
  assert.deepEqual(quote.charges, [{ label: 'Policy fee', amount: 250 }, { label: 'Surplus lines tax (4.85%)', amount: 414.68 }]);
  assert.deepEqual(quote.lines[0], { code: 'REEFER', limit: '$100,000', deductible: '$2,500', requested: '$5,500', premium: 5200 });
  assert.equal(quote.lines[1].requested, 'not stated');
  assert.deepEqual(quote.exclusions, ['Wear and tear.', 'War.']);
  assert.deepEqual(quote.subjectivities, ['Signed application.']);
});

test('leaves out a coverage the email does not quote', () => {
  assert.equal(extractQuote(email, ['POLLUTION'], (code) => names[code]).lines.length, 0);
});
