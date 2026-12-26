import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { applyEscalations, blockedBy, createTask, describeTask, generateTasks, isOverdue, normalizeDue, rankTask, reconcileTasks, slaCompliance } from './taskModel.ts';

const now = '2026-12-08T10:00';
const make = (extra = {}) => createTask({ id: 'T1', caseId: 'UW-1', title: 'Review loss runs', assigneeId: 'UW-01', ...extra }, 'UW-01', now);

test('normalizes the older due date labels', () => {
  assert.equal(normalizeDue('Today · 1:00 PM', now), '2026-12-08T13:00');
  assert.equal(normalizeDue('Tomorrow · 12:00 PM', now), '2026-12-09T12:00');
  assert.equal(normalizeDue('Dec 06, 2026', now), '2026-12-06T17:00');
  assert.equal(normalizeDue('2026-12-20', now), '2026-12-20T17:00');
  assert.equal(normalizeDue('Not set', now), '');
  assert.notEqual(make({ dueDate: 'Not set' }).dueDate, '');
});

test('overdue is derived and does not replace the status', () => {
  const task = make({ dueDate: '2026-12-01', status: 'In Progress' });
  assert.equal(task.status, 'In Progress');
  assert.equal(isOverdue(task, now), true);
});

test('records reassignment and status history, and treats Open as not done', () => {
  const start = [make()];
  const [moved] = reconcileTasks(start, [{ ...start[0], assigneeId: 'UW-02', status: 'Completed' }], 'UW-01', now);
  assert.equal(moved.history.length, 3);
  assert.equal(moved.completedAt, now);
  const [reopened] = reconcileTasks([moved], [{ ...moved, status: 'Open' }], 'UW-01', now);
  assert.equal(reopened.status, 'Not Started');
  assert.equal(reopened.completedAt, '');
});

test('waiting on broker pauses the clock, except on fixed deadlines', () => {
  const start = [make({ dueDate: '2026-12-09T10:00' })];
  const waiting = reconcileTasks(start, [{ ...start[0], status: 'Waiting on Broker' }], 'UW-01', now);
  assert.equal(isOverdue(waiting[0], '2026-12-11T10:00'), false);
  const [resumed] = reconcileTasks(waiting, [{ ...waiting[0], status: 'In Progress' }], 'UW-01', '2026-12-11T10:00');
  assert.equal(resumed.dueDate, '2026-12-12T10:00');

  const fixed = [make({ dueDate: '2026-12-09T10:00', fixedDeadline: true })];
  const [held] = reconcileTasks(fixed, [{ ...fixed[0], status: 'On Hold' }], 'UW-01', now);
  assert.equal(isOverdue(held, '2026-12-11T10:00'), true);
});

test('completing a recurring task creates the next one once', () => {
  const start = [make({ dueDate: '2026-12-08T17:00', recurrenceDays: 7 })];
  const done = reconcileTasks(start, [{ ...start[0], status: 'Completed' }], 'UW-01', now);
  assert.equal(done.length, 2);
  assert.equal(done[0].dueDate, '2026-12-15T17:00');
  const reopened = reconcileTasks(done, [done[0], { ...done[1], status: 'Open' }], 'UW-01', now);
  const again = reconcileTasks(reopened, [reopened[0], { ...reopened[1], status: 'Completed' }], 'UW-01', now);
  assert.equal(again.length, 2);
});

test('dependencies block until the earlier task is closed', () => {
  const first = make();
  const second = make({ id: 'T2', dependsOn: ['T1'] });
  assert.equal(blockedBy(second, [first, second]).length, 1);
  assert.equal(blockedBy(second, [{ ...first, status: 'Completed' }, second]).length, 0);
});

test('escalates once to the manager and flags it for them', () => {
  const start = [make({ dueDate: '2026-12-01' })];
  const once = applyEscalations(start, now, () => 'UW-02', (id) => id);
  assert.equal(once[0].escalatedToId, 'UW-02');
  assert.equal(applyEscalations(once, now, () => 'UW-02', (id) => id), once);
  assert.ok(rankTask(once[0], now, { userId: 'UW-02' }).reasons.includes('Escalated to you'));
});

test('generates workflow and compliance tasks without duplicates', () => {
  const cases = [
    { id: 'UW-1', ownerId: 'UW-01', decision: null, caseCategory: 'Renewals', insured: { effectiveDate: '2027-01-01', proposedState: 'CA' } },
    { id: 'UW-2', ownerId: 'UW-02', decision: 'Bind', caseCategory: 'New business', insured: { effectiveDate: '2026-12-15', proposedState: 'FL' }, riskProfile: { nonAdmitted: true } }
  ];
  const requirements = { 'UW-1': [{ id: 'loss-history', name: 'Prior loss history', status: 'Missing' }] };
  const created = generateTasks(cases, requirements, [], now);
  const titles = created.map((task) => task.title);
  assert.ok(titles.includes('Request Loss Runs from Broker'));
  assert.equal(created.find((task) => task.sourceKey === 'UW-1:nonrenewal:2027-01-01')?.dueDate, '2026-11-02T17:00');
  assert.equal(created.find((task) => task.sourceKey === 'UW-2:surplus-lines-filing')?.dueDate, '2027-01-14T17:00');
  assert.ok(created.some((task) => task.sourceKey === 'UW-2:post-bind-review'));
  assert.equal(generateTasks(cases, requirements, created, now).length, 0);
});

test('measures SLA compliance on completed tasks only', () => {
  assert.equal(slaCompliance([make()]), null);
  const onTime = make({ status: 'Completed', dueDate: '2026-12-10', completedAt: now });
  const late = make({ id: 'T2', status: 'Completed', dueDate: '2026-12-01', completedAt: now });
  assert.equal(slaCompliance([onTime, late]), 50);
});

test('ranks urgent work above routine work and moves blocked tasks down', () => {
  const context = { userId: 'UW-01' };
  const overdue = rankTask(make({ dueDate: '2026-12-01', priority: 'High', category: 'Compliance' }), now, context);
  const preBind = rankTask(make({ dueDate: '2026-12-09', priority: 'High', conditionId: 'QC-1', conditionType: 'Pre-Bind' }), now, context);
  const routine = rankTask(make({ dueDate: '2026-12-30', priority: 'Low' }), now, context);
  assert.ok(overdue.score > preBind.score && preBind.score > routine.score);
  assert.equal(routine.level, 'Low');
  assert.ok(preBind.reasons.includes('Blocks binding'));
  assert.ok(rankTask(make(), now, { ...context, blocked: true }).score < rankTask(make(), now, context).score);
  assert.equal(rankTask(make({ status: 'Completed' }), now, context).level, 'Closed');
});

test('every task has a brief description', () => {
  assert.equal(describeTask(make({ description: 'Own text' })), 'Own text');
  assert.match(describeTask(make({ conditionId: 'QC-1', conditionType: 'Pre-Bind' })), /Binding stays blocked/);
  assert.ok(describeTask(make()).length > 20);
});

test('a new due date on reallocation clears the escalation', () => {
  const escalated = applyEscalations([make({ dueDate: '2026-12-01' })], now, () => 'UW-02', (id) => id);
  const [moved] = reconcileTasks(escalated, [{ ...escalated[0], assigneeId: 'UW-03', dueDate: '2026-12-12T17:00' }], 'UW-01', now);
  assert.equal(moved.escalatedToId, undefined);
  assert.equal(isOverdue(moved, now), false);
});
