// Task Manager rules. Dates are local strings 'YYYY-MM-DDTHH:mm', so they compare as text.

export const TASK_CATEGORIES = [
  'Submission Review', 'Document Review', 'Risk Assessment', 'Information Required', 'Referral & Approval',
  'Rating & Pricing', 'Quote & Bind', 'Compliance', 'Broker Follow-up', 'Policy Conditions'
] as const;
export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export const TASK_STATUSES = ['Not Started', 'In Progress', 'Waiting on Broker', 'Waiting on Approval', 'On Hold', 'Completed', 'Waived'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** The SLA clock stops in these statuses, unless the deadline is fixed (conditions, regulatory dates). */
const PAUSING: string[] = ['Waiting on Broker', 'On Hold'];

export type TaskEvent = { at: string; byId: string; action: string };
export type TaskComment = { at: string; byId: string; text: string };
export type TaskAttachment = { at: string; byId: string; name: string; size: number; url: string };

export type Task = {
  id: string;
  caseId: string;
  title: string;
  description: string;
  category: TaskCategory;
  assigneeId: string; // '' = team queue
  priority: 'High' | 'Medium' | 'Low';
  status: TaskStatus;
  dueDate: string;
  escalateAt: string;
  fixedDeadline: boolean;
  pausedAt: string;
  statusSince: string;
  createdById: string; // 'system' for generated tasks
  createdAt: string;
  updatedAt: string;
  completedAt: string;
  comments: TaskComment[];
  attachments: TaskAttachment[];
  history: TaskEvent[];
  dependsOn: string[];
  recurrenceDays: number;
  sourceKey?: string;
  conditionId?: string;
  conditionType?: string;
  requirementIds?: string[];
  requestDetails?: string;
  waiveReason?: string;
  escalatedAt?: string;
  escalatedToId?: string;
};

export type TaskDraft = Partial<Omit<Task, 'status'>> & { id: string; caseId: string; title: string; status?: string };

export type SlaPolicy = Record<TaskCategory, { dueDays: number; escalateAfterDays: number }>;
export type ComplianceRules = {
  nonRenewalNoticeDays: Record<string, number>; // by state; 'default' for the rest
  surplusLinesFilingDays: number;
  postBindReviewDays: number;
  renewalReviewDays: number;
};
export type TaskConfig = { sla: SlaPolicy; rules: ComplianceRules };

const sla = (dueDays: number, escalateAfterDays = 1) => ({ dueDays, escalateAfterDays });

/** Demo starting values. They are not regulatory advice; Compliance must confirm them. */
export const DEFAULT_CONFIG: TaskConfig = {
  sla: {
    'Submission Review': sla(1), 'Document Review': sla(2), 'Risk Assessment': sla(2), 'Information Required': sla(3, 2),
    'Referral & Approval': sla(1), 'Rating & Pricing': sla(2), 'Quote & Bind': sla(2), 'Compliance': sla(1),
    'Broker Follow-up': sla(2), 'Policy Conditions': sla(5, 2)
  },
  rules: {
    nonRenewalNoticeDays: { default: 60, CA: 60, TX: 60, WA: 60 },
    surplusLinesFilingDays: 30,
    postBindReviewDays: 45,
    renewalReviewDays: 90
  }
};

export const TASK_TEMPLATES: { id: string; title: string; category: TaskCategory; priority: Task['priority']; description: string; recurrenceDays?: number }[] = [
  { id: 'loss-runs', title: 'Request Loss Runs from Broker', category: 'Information Required', priority: 'High', description: 'Ask the broker for currently valued loss runs.' },
  { id: 'mvr', title: 'Verify Driver MVR', category: 'Document Review', priority: 'Medium', description: 'Check violations, licence status and experience for each listed driver.' },
  { id: 'vehicles', title: 'Review Vehicle Schedule', category: 'Document Review', priority: 'Medium', description: 'Match VINs, values and garaging locations to the application.' },
  { id: 'appetite', title: 'Review risk score and appetite', category: 'Risk Assessment', priority: 'Medium', description: 'Confirm class, exposure and guardrail fit.' },
  { id: 'approval', title: 'Seek senior underwriter approval', category: 'Referral & Approval', priority: 'High', description: 'Summarise the referral reason and the requested decision.' },
  { id: 'pricing', title: 'Review pricing deviation', category: 'Rating & Pricing', priority: 'Medium', description: 'Document schedule credits or debits.' },
  { id: 'quote-follow-up', title: 'Follow up on pending quote', category: 'Quote & Bind', priority: 'Medium', description: 'Confirm acceptance or open questions with the broker.' },
  { id: 'licence', title: 'Check producer licence and sanctions', category: 'Compliance', priority: 'High', description: 'Verify licence status, expiry and screening result.' },
  { id: 'broker-weekly', title: 'Weekly broker follow-up', category: 'Broker Follow-up', priority: 'Low', description: 'Chase open information requests.', recurrenceDays: 7 }
];

const pad = (n: number) => String(n).padStart(2, '0');
const parse = (value: string) => new Date(`${value.length === 10 ? `${value}T00:00` : value}:00Z`);
const format = (date: Date) => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
export const addDays = (value: string, days: number) => format(new Date(parse(value).getTime() + days * 86_400_000));
const shiftBy = (value: string, ms: number) => (value ? format(new Date(parse(value).getTime() + ms)) : '');

/** The demo calendar date with the real time of day. */
export const demoNow = (today: string, clock = new Date()) => `${today}T${pad(clock.getHours())}:${pad(clock.getMinutes())}`;

/** Accepts ISO values and the older demo labels ('Today · 1:00 PM', 'Dec 06, 2026', 'Not set'). */
export function normalizeDue(value: string | undefined, now: string): string {
  const text = (value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return text;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return `${text}T17:00`;
  const relative = text.match(/^(Today|Tomorrow)(?:\D+(\d{1,2}):(\d{2})\s*(AM|PM))?/i);
  if (relative) {
    const day = addDays(now, relative[1].toLowerCase() === 'tomorrow' ? 1 : 0).slice(0, 10);
    if (!relative[2]) return `${day}T17:00`;
    const hour = (Number(relative[2]) % 12) + (relative[4].toUpperCase() === 'PM' ? 12 : 0);
    return `${day}T${pad(hour)}:${relative[3]}`;
  }
  const named = text.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/);
  if (named) {
    const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(named[1]) + 1;
    if (month) return `${named[3]}-${pad(month)}-${pad(Number(named[2]))}T17:00`;
  }
  return '';
}

export const isActive = (task: { status: string }) => task.status !== 'Completed' && task.status !== 'Waived';
export const isPaused = (task: Task) => Boolean(task.pausedAt);
export const isOverdue = (task: Task, now: string) => isActive(task) && !isPaused(task) && Boolean(task.dueDate) && task.dueDate < now;
export const isDueSoon = (task: Task, now: string) => isActive(task) && !isPaused(task) && task.dueDate >= now && task.dueDate <= addDays(now, 2);
export const isEscalated = (task: Task, now: string) => isActive(task) && !isPaused(task) && Boolean(task.escalateAt) && task.escalateAt < now;
export const blockedBy = (task: Task, all: Task[]) => all.filter((other) => task.dependsOn.includes(other.id) && isActive(other));

function guessCategory(draft: TaskDraft): TaskCategory {
  if (draft.conditionId) return 'Policy Conditions';
  const title = draft.title.toLowerCase();
  if (/licen|sanction|filing|nonrenewal/.test(title)) return 'Compliance';
  if (draft.requirementIds?.length || /request|coverage details/.test(title)) return 'Information Required';
  if (/follow up|follow-up|intake|confirm .* with/.test(title)) return 'Broker Follow-up';
  if (/quote|bind|deductible/.test(title)) return 'Quote & Bind';
  if (/verify|review/.test(title)) return 'Document Review';
  return 'Submission Review';
}

export function createTask(draft: TaskDraft, actorId: string, now: string, config: TaskConfig = DEFAULT_CONFIG): Task {
  const category = draft.category || guessCategory(draft);
  const policy = config.sla[category];
  const createdById = draft.createdById || actorId;
  const createdAt = draft.createdAt || now;
  const dueDate = normalizeDue(draft.dueDate, now) || `${addDays(createdAt, policy.dueDays).slice(0, 10)}T17:00`;
  const status = (TASK_STATUSES as readonly string[]).includes(draft.status || '') ? (draft.status as TaskStatus) : 'Not Started';
  const fixedDeadline = draft.fixedDeadline ?? Boolean(draft.conditionId);
  return {
    description: '', assigneeId: '', priority: 'Medium', comments: [], attachments: [], dependsOn: [], recurrenceDays: 0,
    ...draft,
    category, status, dueDate, fixedDeadline, createdById, createdAt,
    escalateAt: draft.escalateAt || addDays(dueDate, policy.escalateAfterDays),
    pausedAt: PAUSING.includes(status) && !fixedDeadline ? now : '',
    statusSince: draft.statusSince || createdAt,
    updatedAt: draft.updatedAt || createdAt,
    completedAt: draft.completedAt || '', // unknown for tasks closed before tracking began
    history: draft.history || [{ at: createdAt, byId: createdById, action: 'Task created' }]
  };
}

/**
 * Applies an edit to the task list: fills in new tasks, records history, pauses or resumes
 * the SLA clock and creates the next occurrence of a recurring task.
 */
export function reconcileTasks(previous: Task[], next: TaskDraft[], actorId: string, now: string, config: TaskConfig = DEFAULT_CONFIG, nameOf: (id: string) => string = (id) => id): Task[] {
  const before = new Map(previous.map((task) => [task.id, task]));
  const followUps: Task[] = [];
  const result = next.map((raw) => {
    const old = before.get(raw.id);
    if (!old) return createTask(raw, actorId, now, config);
    if (raw === (old as TaskDraft)) return old;

    // Older screens still write 'Open' to mean "not done".
    const status = (raw.status === 'Open' ? (isActive(old) ? old.status : 'Not Started') : raw.status || old.status) as TaskStatus;
    const task: Task = { ...old, ...(raw as Partial<Task>), status };
    const changes: string[] = [];

    if (task.assigneeId !== old.assigneeId) {
      changes.push(`Reassigned from ${old.assigneeId ? nameOf(old.assigneeId) : 'Team queue'} to ${task.assigneeId ? nameOf(task.assigneeId) : 'Team queue'}`);
    }
    if (task.priority !== old.priority) changes.push(`Priority ${old.priority} → ${task.priority}`);
    if (task.dueDate !== old.dueDate) {
      task.dueDate = normalizeDue(task.dueDate, now) || old.dueDate;
      task.escalateAt = addDays(task.dueDate, config.sla[task.category].escalateAfterDays);
      task.escalatedAt = undefined;
      task.escalatedToId = undefined;
      changes.push(`Due date ${old.dueDate.replace('T', ' ')} → ${task.dueDate.replace('T', ' ')}`);
    }
    if (task.status !== old.status) {
      changes.push(`Status ${old.status} → ${task.status}${task.status === 'Waived' && task.waiveReason ? ` (${task.waiveReason})` : ''}`);
      task.statusSince = now;
      const pauses = PAUSING.includes(task.status) && !task.fixedDeadline;
      if (pauses && !old.pausedAt) task.pausedAt = now;
      if (!pauses && old.pausedAt) {
        const pausedMs = parse(now).getTime() - parse(old.pausedAt).getTime();
        task.dueDate = shiftBy(task.dueDate, pausedMs);
        task.escalateAt = shiftBy(task.escalateAt, pausedMs);
        task.pausedAt = '';
      }
      task.completedAt = task.status === 'Completed' ? now : '';

      if (task.status === 'Completed' && task.recurrenceDays > 0) {
        const id = `${task.id.split('~')[0]}~${addDays(task.dueDate, task.recurrenceDays).slice(0, 10)}`;
        if (!next.some((item) => item.id === id)) {
          followUps.push(createTask({
            id, caseId: task.caseId, title: task.title, description: task.description, category: task.category,
            assigneeId: task.assigneeId, priority: task.priority, recurrenceDays: task.recurrenceDays,
            fixedDeadline: task.fixedDeadline, dueDate: addDays(task.dueDate, task.recurrenceDays), createdById: 'system'
          }, 'system', now, config));
        }
      }
    }
    if (!changes.length) return task;
    task.updatedAt = now;
    task.history = [...old.history, ...changes.map((action) => ({ at: now, byId: actorId, action }))];
    return task;
  });
  return followUps.length ? [...followUps, ...result] : result;
}

/** Records the escalation once, to the assignee's manager. Returns the same list if nothing changed. */
export function applyEscalations(tasks: Task[], now: string, managerOf: (id: string) => string, nameOf: (id: string) => string): Task[] {
  let changed = false;
  const result = tasks.map((task) => {
    if (task.escalatedAt || !isEscalated(task, now)) return task;
    changed = true;
    const managerId = managerOf(task.assigneeId);
    return {
      ...task, escalatedAt: now, escalatedToId: managerId, updatedAt: now,
      history: [...task.history, { at: now, byId: 'system', action: `SLA breached; escalated to ${managerId ? nameOf(managerId) : 'team manager'}` }]
    };
  });
  return changed ? result : tasks;
}

type CaseForTasks = {
  id: string;
  ownerId: string;
  decision?: string | null;
  caseCategory?: string;
  insured: { effectiveDate?: string; proposedState?: string };
  broker?: { producerName?: string };
  riskProfile?: { nonAdmitted?: boolean };
  eligibility?: { parties?: { role: string; name: string; licenseStatus?: string; licenseExpiry?: string }[] };
};
type RequirementState = { id: string; name: string; status: string };

/** Tasks the workflow should have but does not yet. A waived or completed one is never recreated. */
export function generateTasks(cases: CaseForTasks[], requirements: Record<string, RequirementState[]>, existing: Task[], now: string, config: TaskConfig = DEFAULT_CONFIG): Task[] {
  const known = new Set(existing.map((task) => task.sourceKey).filter(Boolean));
  const created: Task[] = [];
  const add = (key: string, draft: Omit<TaskDraft, 'id'>) => {
    if (known.has(key)) return;
    known.add(key);
    created.push(createTask({ ...draft, id: `TSK-A-${key.replace(/[^A-Za-z0-9]+/g, '-')}`, sourceKey: key, createdById: 'system' }, 'system', now, config));
  };

  for (const item of cases) {
    const base = { caseId: item.id, assigneeId: item.ownerId };
    const bound = item.decision === 'Bind';
    const effective = item.insured.effectiveDate;
    const state = item.insured.proposedState || '';
    const noticeDays = config.rules.nonRenewalNoticeDays[state] ?? config.rules.nonRenewalNoticeDays.default;
    const at = (day: string, offset: number) => `${addDays(day, offset).slice(0, 10)}T17:00`;

    if (!bound) {
      for (const requirement of requirements[item.id] || []) {
        if (!['loss-history', 'business-plan'].includes(requirement.id) || !['Missing', 'Incomplete', 'Conflicting', 'Invalid'].includes(requirement.status)) continue;
        // Skip when someone already raised a request for this requirement.
        if (existing.some((task) => task.caseId === item.id && isActive(task) && task.requirementIds?.includes(requirement.id))) continue;
        add(`${item.id}:requirement:${requirement.id}`, {
          ...base,
          title: requirement.id === 'loss-history' ? 'Request Loss Runs from Broker' : `Request ${requirement.name} from Broker`,
          description: `${requirement.name} is ${requirement.status.toLowerCase()} on this submission.`,
          category: 'Information Required', priority: 'High', requirementIds: [requirement.id]
        });
      }
      const producer = item.eligibility?.parties?.find((party) => party.role === 'Producer');
      const licenceRaised = existing.some((task) => task.caseId === item.id && isActive(task) && /producer licen/i.test(task.title));
      if (producer && !licenceRaised && (producer.licenseStatus !== 'Valid' || (/^\d{4}-/.test(producer.licenseExpiry || '') && producer.licenseExpiry! <= addDays(now, 30).slice(0, 10)))) {
        add(`${item.id}:producer-licence`, {
          ...base, title: `Resolve producer licence for ${producer.name}`,
          description: `Licence status: ${producer.licenseStatus}. Expiry: ${producer.licenseExpiry}.`,
          category: 'Compliance', priority: 'High'
        });
      }
      if (effective && item.caseCategory === 'Renewals') {
        add(`${item.id}:nonrenewal:${effective}`, {
          ...base, title: `Nonrenewal / conditional renewal notice deadline (${state})`,
          description: `${noticeDays} days before the ${effective} renewal date. Confirm whether notice was required and sent.`,
          category: 'Compliance', priority: 'High', dueDate: at(effective, -noticeDays), fixedDeadline: true
        });
      }
    } else if (effective) {
      const expiry = `${Number(effective.slice(0, 4)) + 1}${effective.slice(4)}`;
      add(`${item.id}:renewal-review:${expiry}`, {
        ...base, title: `Renewal review for policy expiring ${expiry}`,
        description: `Starts ${config.rules.renewalReviewDays} days before expiry.`,
        category: 'Submission Review', dueDate: at(expiry, -config.rules.renewalReviewDays), recurrenceDays: 365
      });
      add(`${item.id}:nonrenewal:${expiry}`, {
        ...base, title: `Nonrenewal notice deadline (${state})`,
        description: `${noticeDays} days before expiry on ${expiry}.`,
        category: 'Compliance', priority: 'High', dueDate: at(expiry, -noticeDays), fixedDeadline: true
      });
      if (item.caseCategory === 'New business') {
        add(`${item.id}:post-bind-review`, {
          ...base, title: 'Post-bind underwriting review',
          description: `Due ${config.rules.postBindReviewDays} days after the effective date.`,
          category: 'Policy Conditions', dueDate: at(effective, config.rules.postBindReviewDays), fixedDeadline: true
        });
      }
      if (item.riskProfile?.nonAdmitted) {
        add(`${item.id}:surplus-lines-filing`, {
          ...base, title: `Surplus lines filing (${state})`,
          description: `Due ${config.rules.surplusLinesFilingDays} days after the effective date. Confirm the state window with Compliance.`,
          category: 'Compliance', priority: 'High', dueDate: at(effective, config.rules.surplusLinesFilingDays), fixedDeadline: true
        });
      }
    }
  }
  return created;
}

export type Urgency = { score: number; level: 'Critical' | 'High' | 'Medium' | 'Low' | 'Closed'; reasons: string[] };
export type UrgencyContext = {
  userId: string;
  /** Quote due date of the submission, while it is not yet bound. */
  quoteDueDate?: string;
  blocked?: boolean;
  infoReceived?: boolean;
};

/**
 * Ranks a task by what needs attention first. Fixed, explainable weights; no AI model is involved.
 * The reasons are the reminders and notifications that apply to the task.
 */
export function rankTask(task: Task, now: string, context: UrgencyContext): Urgency {
  if (!isActive(task)) return { score: 0, level: 'Closed', reasons: [] };
  let score = { High: 20, Medium: 10, Low: 0 }[task.priority];
  const reasons: string[] = [];
  const add = (points: number, reason: string) => {
    score += points;
    reasons.push(reason);
  };

  if (isEscalated(task, now)) add(40, task.escalatedToId === context.userId && task.assigneeId !== context.userId ? 'Escalated to you' : 'SLA breached');
  if (isOverdue(task, now)) {
    const days = Math.floor((parse(now).getTime() - parse(task.dueDate).getTime()) / 86_400_000);
    add(30 + Math.min(days, 10), days > 0 ? `Overdue by ${days} day${days === 1 ? '' : 's'}` : 'Overdue since today');
  } else if (isDueSoon(task, now)) {
    if (task.dueDate <= addDays(now, 1)) add(20, 'Due within 24 hours');
    else add(12, 'Due within 48 hours');
  }
  if (task.conditionType === 'Pre-Bind') add(12, 'Blocks binding');
  if (task.category === 'Compliance') add(10, 'Compliance');
  if (context.quoteDueDate && context.quoteDueDate <= addDays(now, 2).slice(0, 10)) add(10, 'Quote due soon');
  if (task.status === 'Waiting on Approval') add(8, 'Approval pending');
  if (task.status === 'Waiting on Broker' && task.statusSince <= addDays(now, -2)) add(8, 'Broker response reminder');
  if (context.infoReceived) add(6, 'Info received: ready to close');
  if (isPaused(task)) add(-20, 'SLA paused');
  if (context.blocked) add(-30, 'Blocked by another task');

  return { score, level: score >= 70 ? 'Critical' : score >= 45 ? 'High' : score >= 25 ? 'Medium' : 'Low', reasons };
}

const CATEGORY_BRIEF: Record<TaskCategory, string> = {
  'Submission Review': 'Review the submission and confirm the application details are complete and consistent.',
  'Document Review': 'Check the supporting documents against the application and note any gaps or mismatches.',
  'Risk Assessment': 'Assess the risk score, appetite fit and key risk factors.',
  'Information Required': 'Get the missing information or document from the broker and record the response.',
  'Referral & Approval': 'Review the referred item and record the approval decision.',
  'Rating & Pricing': 'Check the premium, rating factors and any pricing deviation.',
  'Quote & Bind': 'Move the quote forward: confirm terms, acceptance and anything open before binding.',
  'Compliance': 'Complete the licence, screening or regulatory check and record the result.',
  'Broker Follow-up': 'Follow up with the broker on the open point and record what they confirm.',
  'Policy Conditions': 'Confirm the policy condition has been met and keep the evidence on file.'
};

/** The task's own description, or a brief one built from what the task is. */
export function describeTask(task: Task): string {
  if (task.description.trim()) return task.description;
  if (task.conditionId) {
    const effect = task.conditionType === 'Pre-Bind' ? 'Binding stays blocked until it is verified.' : 'It is tracked after the policy is bound.';
    return `Verify that this ${task.conditionType || 'quote'} condition has been met. ${effect}`;
  }
  return CATEGORY_BRIEF[task.category];
}

/** On-time share of completed tasks, or null when there is nothing to measure. */
export function slaCompliance(tasks: Task[]): number | null {
  const done = tasks.filter((task) => task.status === 'Completed' && task.dueDate && task.completedAt);
  return done.length ? Math.round((done.filter((task) => task.completedAt <= task.dueDate).length / done.length) * 100) : null;
}
