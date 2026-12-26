import test from 'node:test';
import assert from 'node:assert/strict';
import { assess, gradeFor, responsesFor } from './scorecardRules.ts';

// Arjun's assessment of Lone Pine in the story: 4, 4, 3, 2, 4
const story = { mgmt: { score: 4 }, maint: { score: 4 }, mvr: { score: 3 }, tech: { score: 2 }, fin: { score: 4 } };

test('weighted overall score is 3.45 and the grade is B, as in the story', () => {
  const result = assess(responsesFor('a1', {}, story));
  assert.equal(result.score, 3.45);
  assert.equal(result.grade, 'B');
  assert.deepEqual(result.rows.map((r) => r.contribution), [0.8, 1, 0.75, 0.3, 0.6]);
});

test('weights add up to 1', () => {
  const total = assess(responsesFor('a1', {}, story)).rows.reduce((n, r) => n + r.weight, 0);
  assert.equal(Math.round(total * 100), 100);
});

test('no grade until every dimension is answered, and the underwriter answer wins', () => {
  const partial = assess(responsesFor('a1', { yearsInBusiness: 10, maxMvrPoints: 7 }));
  assert.equal(partial.grade, '');
  assert.equal(partial.missing, 3);
  assert.equal(responsesFor('a1', { maxMvrPoints: 7 }).find((r) => r.dimension_id === 'mvr')?.score, 3);
  assert.equal(responsesFor('a1', { maxMvrPoints: 7 }, { mvr: { score: 5 } }).find((r) => r.dimension_id === 'mvr')?.score, 5);
});

test('grade bands', () => {
  assert.deepEqual([4.5, 4, 3.99, 3, 2.5, 1.9].map(gradeFor), ['A', 'A', 'B', 'B', 'C', 'D']);
});
